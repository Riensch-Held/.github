import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { format, subMonths, startOfMonth, endOfMonth, subDays } from "date-fns";
import { de } from "date-fns/locale";
import { CalendarIcon, FileText, Building2, RefreshCw, Euro, Package, AlertCircle, Truck, Edit, Check, X, AlertTriangle, Tag, History } from "lucide-react";
import { cn } from "@/lib/utils";

interface SendCloudShipment {
  id: string;
  tracking_number: string | null;
  tracking_url: string | null;
  carrier_name: string | null;
  status: string | null;
  created_at: string;
  shipment_date: string | null;
  parcel_items: ParcelItem[] | null;
}

interface ParcelItem {
  description: string;
  quantity: number;
  sku: string;
  product_id: string;
  value: string;
}

interface ProductLineItem {
  articleNumber: string;           // Formatierte Artikelnummer (z.B. "421.60.00")
  rawArticleNumber: string;        // Rohe 9-stellige Artikelnummer (z.B. "604216000")
  productName: string;             // Produktname aus Katalog
  skuQuantity: number;             // SKU-Menge pro Bestellung (aus SendCloud parcel_item.quantity)
  labelCount: number;              // Anzahl SendCloud-Labels/Bestellungen
  totalQuantity: number;           // skuQuantity × labelCount = Gesamtmenge
  unitCode: string;                // Einheitencode (S, M, L, STK) - bestimmt den Preis
  unitPrice: number;               // Preis pro Einheit (aus Katalog nach unitCode)
  customPrice: number | null;      // Individueller Festpreis (nur lokal gespeichert)
  totalPrice: number;              // totalQuantity × effectivePrice
  trackingNumbers?: string[];      // Tracking-Nummern für Nachverfolgung
}

interface InvoiceSummary {
  subsidiary: string;
  periodStart: Date;
  periodEnd: Date;
  totalOrders: number;
  totalShipments: number;
  totalProducts: number;
  grossRevenue: number;
  platformFees: number;
  netAmount: number;
  productLines: ProductLineItem[];
  dataSource: 'SendCloud' | 'Shopify';
  gapWarnings: GapWarning[];
}

interface GapWarning {
  type: 'missing_label' | 'quantity_mismatch' | 'unmatched_order';
  message: string;
  articleNumber?: string;
  expectedQuantity?: number;
  actualQuantity?: number;
}

interface StoredInvoice {
  id: string;
  invoice_number: string;
  subsidiary_code: string;
  subsidiary_name: string;
  period_start: string;
  period_end: string;
  total_orders: number;
  gross_revenue: number;
  platform_fees: number;
  net_amount: number;
  status: string;
  sent_at: string | null;
  sent_to: string | null;
  created_at: string;
}

interface PricingCatalogItem {
  article_number: string;
  product_name: string;
  unit_price: number;
  category: string | null;
}

// Custom prices storage key
const CUSTOM_PRICES_KEY = 'subsidiary_custom_prices';

const SUBSIDIARIES = [
  { id: '123-filter', name: '1-2-3 Filter GmbH', email: 'buchhaltung@123filter.de' },
  { id: 'fnac', name: 'Finum North America Corp', email: 'accounting@finumna.com' },
];

const QUICK_RANGES = [
  { label: 'Aktueller Monat', getValue: () => ({ start: startOfMonth(new Date()), end: new Date() }) },
  { label: 'Letzter Monat', getValue: () => ({ start: startOfMonth(subMonths(new Date(), 1)), end: endOfMonth(subMonths(new Date(), 1)) }) },
  { label: 'Letzte 3 Monate', getValue: () => ({ start: startOfMonth(subMonths(new Date(), 3)), end: new Date() }) },
  { label: 'Letzte 7 Tage', getValue: () => ({ start: subDays(new Date(), 7), end: new Date() }) },
  { label: 'Letzte 30 Tage', getValue: () => ({ start: subDays(new Date(), 30), end: new Date() }) },
];

// Note: Unit code determines price tier, NOT quantity multiplication
// Each unit code has its own price in the catalog - no multiplier needed

// Parse SKU to extract article number and unit code
interface ParsedSKU {
  raw: string;
  formatted: string;
  unitCode: string;
}

function parseShopifySKU(sku: string): ParsedSKU | null {
  if (!sku) return null;
  const trimmed = sku.trim();
  
  // Format 1: "604207212 M" or "604207212 STK" (9-digit + unit code)
  const simpleFormat = trimmed.match(/^(\d{9})\s+([A-Za-z]+)$/);
  if (simpleFormat) {
    const num = simpleFormat[1];
    const unitCode = simpleFormat[2].toUpperCase();
    return { 
      raw: num, 
      formatted: `${num.slice(2, 5)}.${num.slice(5, 7)}.${num.slice(7, 9)}`,
      unitCode,
    };
  }
  
  // Format 2: "60/420.67.00 STK" or "63/421.60.00 STK" (German format + unit)
  // Prefix (60/63) + formatted article number + unit code
  const germanFormat = trimmed.match(/^(\d{2})\/(\d{3})\.(\d{2})\.(\d{2})\s*([A-Za-z]+)?$/);
  if (germanFormat) {
    // Reconstruct 9-digit number: prefix + article number digits
    const raw = germanFormat[1] + germanFormat[2] + germanFormat[3] + germanFormat[4];
    const unitCode = (germanFormat[5] || 'STK').toUpperCase();
    return { 
      raw, 
      formatted: `${germanFormat[2]}.${germanFormat[3]}.${germanFormat[4]}`,
      unitCode,
    };
  }
  
  // Format 3: "644231600 STK" (9-digit with spaces before unit)
  const nineDigitWithUnit = trimmed.match(/^(\d{9})\s*([A-Za-z]+)$/);
  if (nineDigitWithUnit) {
    const num = nineDigitWithUnit[1];
    const unitCode = nineDigitWithUnit[2].toUpperCase();
    return { 
      raw: num, 
      formatted: `${num.slice(2, 5)}.${num.slice(5, 7)}.${num.slice(7, 9)}`,
      unitCode,
    };
  }
  
  // Format 4: "420.57.20" (dot format) - assume STK
  const dotFormat = trimmed.match(/^(\d{3})\.(\d{2})\.(\d{2})$/);
  if (dotFormat) {
    return { 
      raw: `60${dotFormat[1]}${dotFormat[2]}${dotFormat[3]}`,
      formatted: `${dotFormat[1]}.${dotFormat[2]}.${dotFormat[3]}`,
      unitCode: 'STK',
    };
  }
  
  // Format 5: Pure 9-digit - assume STK
  const pureNumber = trimmed.match(/^(\d{9})$/);
  if (pureNumber) {
    const num = pureNumber[1];
    return { 
      raw: num, 
      formatted: `${num.slice(2, 5)}.${num.slice(5, 7)}.${num.slice(7, 9)}`,
      unitCode: 'STK',
    };
  }
  
  return null;
}

// Helper to load custom prices from localStorage
function loadCustomPrices(): Record<string, number> {
  try {
    const stored = localStorage.getItem(CUSTOM_PRICES_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

// Helper to save custom prices to localStorage
function saveCustomPrices(prices: Record<string, number>) {
  localStorage.setItem(CUSTOM_PRICES_KEY, JSON.stringify(prices));
}

export const SubsidiaryInvoiceGenerator = () => {
  const [selectedSubsidiary, setSelectedSubsidiary] = useState<string>('123-filter');
  const [dateFrom, setDateFrom] = useState<Date>(startOfMonth(subMonths(new Date(), 1)));
  const [dateTo, setDateTo] = useState<Date>(endOfMonth(subMonths(new Date(), 1)));
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [invoiceSummary, setInvoiceSummary] = useState<InvoiceSummary | null>(null);
  const [storedInvoices, setStoredInvoices] = useState<StoredInvoice[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);
  const [pricingCatalog, setPricingCatalog] = useState<Map<string, PricingCatalogItem>>(new Map());
  const [customPrices, setCustomPrices] = useState<Record<string, number>>(loadCustomPrices());
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [tempPrice, setTempPrice] = useState<string>('');
  const { toast } = useToast();

  // Validate date range
  useEffect(() => {
    const today = new Date();
    const ninetyDaysAgo = new Date(today.getTime() - 90 * 24 * 60 * 60 * 1000);
    
    if (dateFrom < ninetyDaysAgo) {
      setDateError('Startdatum muss innerhalb der letzten 90 Tage liegen');
    } else if (dateTo < dateFrom) {
      setDateError('Enddatum muss nach dem Startdatum liegen');
    } else {
      setDateError(null);
    }
  }, [dateFrom, dateTo]);

  // Set default email when subsidiary changes
  useEffect(() => {
    const sub = SUBSIDIARIES.find(s => s.id === selectedSubsidiary);
    if (sub) setRecipientEmail(sub.email);
  }, [selectedSubsidiary]);

  // Load pricing catalog
  useEffect(() => {
    const loadPricing = async () => {
      const { data } = await supabase
        .from('product_pricing_catalog')
        .select('article_number, product_name, unit_price, category')
        .eq('is_active', true);
      
      if (data) {
        const map = new Map<string, PricingCatalogItem>();
        data.forEach(p => map.set(p.article_number, p));
        setPricingCatalog(map);
      }
    };
    loadPricing();
  }, []);

  const fetchInvoiceHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from('subsidiary_invoices')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      setStoredInvoices(data || []);
    } catch (error) {
      console.error('Error fetching invoice history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchInvoiceHistory();
  }, []);

  // Handle custom price edit
  const startEditPrice = (articleNumber: string, currentPrice: number) => {
    setEditingPrice(articleNumber);
    setTempPrice(currentPrice.toFixed(2));
  };

  const saveCustomPrice = (rawArticleNumber: string) => {
    const price = parseFloat(tempPrice.replace(',', '.'));
    if (isNaN(price) || price < 0) {
      toast({ title: "Ungültiger Preis", variant: "destructive" });
      return;
    }
    
    const newPrices = { ...customPrices, [rawArticleNumber]: price };
    setCustomPrices(newPrices);
    saveCustomPrices(newPrices);
    setEditingPrice(null);
    
    // Recalculate totals
    if (invoiceSummary) {
      const updatedLines = invoiceSummary.productLines.map(line => {
        if (line.rawArticleNumber === rawArticleNumber) {
          const newCustomPrice = price;
          // totalPrice = totalQuantity × customPrice
          return {
            ...line,
            customPrice: newCustomPrice,
            totalPrice: line.totalQuantity * newCustomPrice,
          };
        }
        return line;
      });
      
      const netAmount = updatedLines.reduce((sum, p) => sum + p.totalPrice, 0);
      setInvoiceSummary({
        ...invoiceSummary,
        productLines: updatedLines,
        grossRevenue: netAmount,
        netAmount,
      });
    }
    
    toast({ 
      title: "Festpreis gespeichert", 
      description: `Individueller Festpreis €${price.toFixed(2)} wird beim Reload beibehalten.` 
    });
  };

  // Helper function to recalculate invoice summary with given custom prices
  const updateInvoiceSummaryWithPrices = useCallback((newCustomPrices: Record<string, number>) => {
    if (!invoiceSummary) return;
    
    const updatedLines = invoiceSummary.productLines.map(line => {
      const hasCustomPrice = line.rawArticleNumber in newCustomPrices;
      const customPrice = hasCustomPrice ? newCustomPrices[line.rawArticleNumber] : null;
      const catalogPrice = pricingCatalog.get(line.rawArticleNumber)?.unit_price || line.unitPrice;
      const effectivePrice = customPrice !== null ? customPrice : catalogPrice;
      
      // totalPrice = totalQuantity × effectivePrice (Gesamtmenge × Preis pro Einheit)
      return {
        ...line,
        customPrice,
        unitPrice: catalogPrice,
        totalPrice: line.totalQuantity * effectivePrice,
      };
    });
    
    const netAmount = updatedLines.reduce((sum, p) => sum + p.totalPrice, 0);
    setInvoiceSummary({
      ...invoiceSummary,
      productLines: updatedLines,
      grossRevenue: netAmount,
      netAmount,
    });
  }, [invoiceSummary, pricingCatalog]);

  // Helper function to recalculate invoice summary with current custom prices
  const recalculateInvoiceSummary = useCallback(() => {
    updateInvoiceSummaryWithPrices(customPrices);
  }, [customPrices, updateInvoiceSummaryWithPrices]);

  const removeCustomPrice = (rawArticleNumber: string) => {
    const newPrices = { ...customPrices };
    delete newPrices[rawArticleNumber];
    setCustomPrices(newPrices);
    saveCustomPrices(newPrices);
    setEditingPrice(null);
    
    // Recalculate totals with updated prices
    updateInvoiceSummaryWithPrices(newPrices);
    
    toast({ title: "Festpreis entfernt" });
  };

  // Clear all custom prices with confirmation
  const clearAllCustomPrices = () => {
    const currentCount = Object.keys(customPrices).length;
    
    if (currentCount === 0) {
      toast({ title: "Keine Festpreise", description: "Es sind keine individuellen Festpreise gesetzt." });
      return;
    }
    
    if (confirm(`Möchten Sie wirklich alle ${currentCount} individuellen Festpreise entfernen?`)) {
      // Clear custom prices and update localStorage
      const newPrices: Record<string, number> = {};
      setCustomPrices(newPrices);
      saveCustomPrices(newPrices);
      
      // Recalculate totals with empty custom prices
      updateInvoiceSummaryWithPrices(newPrices);
      
      toast({ 
        title: "Alle Festpreise entfernt", 
        description: `${currentCount} Festpreise wurden zurückgesetzt.` 
      });
    }
  };

  // Aggregate products from SendCloud parcel_items - only count items with labels
  const aggregateFromSendCloud = (shipments: SendCloudShipment[]): { products: ProductLineItem[], gapWarnings: GapWarning[] } => {
    const productMap = new Map<string, ProductLineItem>();
    const gapWarnings: GapWarning[] = [];
    
    // Count labels per shipment
    let totalLabels = 0;
    
    for (const shipment of shipments) {
      const items = shipment.parcel_items || [];
      const trackingNumber = shipment.tracking_number || '';
      
      // Only count if there's a tracking number (label was created)
      if (!trackingNumber) {
        gapWarnings.push({
          type: 'missing_label',
          message: `Sendung ohne Tracking-Nr. übersprungen (ID: ${shipment.id.slice(0, 8)}...)`,
        });
        continue;
      }
      
      totalLabels++;
      
      for (const item of items) {
        const parsed = parseShopifySKU(item.sku);
        const rawArticleNumber = parsed?.raw || item.sku || 'unknown';
        const displayArticleNumber = parsed?.formatted || item.sku;
        const unitCode = parsed?.unitCode || 'STK';
        const orderQty = item.quantity || 1;
        
        // Price lookup key: article number + unit code (e.g., "604207212_STK", "604207212_M")
        const priceKey = `${rawArticleNumber}_${unitCode}`;
        
        // Check for custom price first, then catalog price
        const hasCustomPrice = priceKey in customPrices;
        const customPrice = hasCustomPrice ? customPrices[priceKey] : null;
        
        // Price lookup by article+unit combo - try exact match first
        let priceInfo = pricingCatalog.get(priceKey);
        
        // Fallback: try STK if unit not found
        if (!priceInfo && unitCode !== 'STK') {
          const fallbackKey = `${rawArticleNumber}_STK`;
          priceInfo = pricingCatalog.get(fallbackKey);
          if (priceInfo) {
            console.log(`Price fallback: ${priceKey} → ${fallbackKey}`);
          }
        }
        
        // Second fallback: search for any matching article number
        if (!priceInfo) {
          // Search for any price entry starting with this article number
          for (const [key, value] of pricingCatalog.entries()) {
            if (key.startsWith(rawArticleNumber + '_')) {
              priceInfo = value;
              console.log(`Price search fallback: ${priceKey} → ${key}`);
              break;
            }
          }
        }
        
        const catalogPrice = priceInfo?.unit_price || parseFloat(item.value) || 0;
        const effectivePrice = customPrice !== null ? customPrice : catalogPrice;
        const productName = priceInfo?.product_name || item.description || 'Unbekannt';
        
        // Log for debugging
        if (!priceInfo) {
          console.warn(`No price found for SKU: ${item.sku} → priceKey: ${priceKey}`);
        }
        
        // Aggregate key: article number + unit code (same product, same unit)
        const aggregateKey = `${rawArticleNumber}_${unitCode}`;
        
        if (productMap.has(aggregateKey)) {
          const existing = productMap.get(aggregateKey)!;
          // Aggregate: sum total quantity across all labels, increment label count
          existing.totalQuantity += orderQty;  // Add this order's quantity to running total
          existing.labelCount += 1;            // Increment label/order count
          existing.totalPrice = existing.totalQuantity * (existing.customPrice !== null ? existing.customPrice : existing.unitPrice);
          if (trackingNumber && !existing.trackingNumbers?.includes(trackingNumber)) {
            existing.trackingNumbers = [...(existing.trackingNumbers || []), trackingNumber];
          }
        } else {
          // New entry: first label for this article+unit combo
          productMap.set(aggregateKey, {
            articleNumber: displayArticleNumber,
            rawArticleNumber: priceKey, // Store the full priceKey for custom price lookup
            productName: `${productName} (${unitCode})`,
            skuQuantity: orderQty,             // SKU quantity from first order (for display)
            labelCount: 1,                     // First label
            totalQuantity: orderQty,           // Running total starts with first order
            unitCode,
            unitPrice: catalogPrice,
            customPrice,
            totalPrice: orderQty * effectivePrice,
            trackingNumbers: trackingNumber ? [trackingNumber] : [],
          });
        }
      }
    }
    
    // Check for products without matching price
    for (const [key, product] of productMap.entries()) {
      if (product.unitPrice === 0 && product.customPrice === null) {
        gapWarnings.push({
          type: 'quantity_mismatch',
          message: `Kein Preis gefunden für: ${product.productName} (Art.Nr: ${product.rawArticleNumber})`,
          articleNumber: product.rawArticleNumber,
        });
      }
    }
    
    const products = Array.from(productMap.values())
      .filter(p => p.totalQuantity > 0 && p.articleNumber)
      .sort((a, b) => b.totalPrice - a.totalPrice);
    
    return { products, gapWarnings };
  };

  const fetchDataForPeriod = async () => {
    if (dateError) {
      toast({ title: "Ungültiger Zeitraum", description: dateError, variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const periodStart = format(dateFrom, 'yyyy-MM-dd');
      const periodEnd = format(dateTo, 'yyyy-MM-dd');

      // Fetch SendCloud shipments - use shipment_date for correct filtering
      const { data: shipments, error: shipmentsError } = await supabase
        .from('sendcloud_shipments')
        .select('*')
        .gte('shipment_date', periodStart)
        .lte('shipment_date', periodEnd + 'T23:59:59')
        .order('shipment_date', { ascending: false });

      if (shipmentsError) throw shipmentsError;

      const totalShipments = shipments?.length || 0;
      const subsidiary = SUBSIDIARIES.find(s => s.id === selectedSubsidiary);

      let productLines: ProductLineItem[] = [];
      let dataSource: 'SendCloud' | 'Shopify' = 'SendCloud';
      let gapWarnings: GapWarning[] = [];

      if (shipments && shipments.length > 0) {
        // Map to our interface type
        const typedShipments: SendCloudShipment[] = shipments.map(s => ({
          id: s.id,
          tracking_number: s.tracking_number,
          tracking_url: s.tracking_url,
          carrier_name: s.carrier_name,
          status: s.status,
          created_at: s.created_at ?? '',
          shipment_date: s.shipment_date,
          parcel_items: Array.isArray(s.parcel_items) ? s.parcel_items as unknown as ParcelItem[] : [],
        }));
        const result = aggregateFromSendCloud(typedShipments);
        productLines = result.products;
        gapWarnings = result.gapWarnings;
      } else {
        dataSource = 'Shopify';
        gapWarnings.push({
          type: 'missing_label',
          message: 'Keine SendCloud-Daten gefunden. Bitte SendCloud synchronisieren.',
        });
        toast({
          title: "Hinweis",
          description: "Keine SendCloud-Daten gefunden. Bitte SendCloud synchronisieren.",
          variant: "destructive",
        });
      }

      const totalProducts = productLines.reduce((sum, p) => sum + p.totalQuantity, 0);
      const grossRevenue = productLines.reduce((sum, p) => sum + p.totalPrice, 0);

      setInvoiceSummary({
        subsidiary: subsidiary?.name || '',
        periodStart: dateFrom,
        periodEnd: dateTo,
        totalOrders: totalShipments, // Same as shipments now
        totalShipments,
        totalProducts,
        grossRevenue,
        platformFees: 0,
        netAmount: grossRevenue,
        productLines,
        dataSource,
        gapWarnings,
      });

      toast({
        title: "Daten geladen",
        description: `${totalShipments} Sendungen mit ${totalProducts} Artikeln (${productLines.length} Positionen)`,
      });
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Fehler", description: "Daten konnten nicht geladen werden", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const generateInvoice = async () => {
    if (!invoiceSummary) return;
    
    setGenerating(true);
    try {
      const subsidiary = SUBSIDIARIES.find(s => s.id === selectedSubsidiary);
      
      const { data, error } = await supabase.functions.invoke('generate-subsidiary-invoice', {
        body: {
          subsidiaryCode: selectedSubsidiary,
          subsidiaryName: subsidiary?.name || '',
          periodStart: format(invoiceSummary.periodStart, 'yyyy-MM-dd'),
          periodEnd: format(invoiceSummary.periodEnd, 'yyyy-MM-dd'),
          useSendCloudData: true,
          sendEmail,
          recipientEmail: sendEmail ? recipientEmail : undefined,
        },
      });

      if (error) throw error;

      toast({
        title: "Rechnung erstellt",
        description: `${data.invoice.invoiceNumber} - ${data.invoice.totalProducts} Artikel, €${data.invoice.netAmount.toFixed(2)} (${data.invoice.dataSource})`,
      });

      await fetchInvoiceHistory();

      // Open print preview
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(generateInvoiceHTML(data.invoiceData));
        printWindow.document.close();
      }
    } catch (error) {
      console.error('Error generating invoice:', error);
      toast({ title: "Fehler", description: "Rechnung konnte nicht erstellt werden", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const generateInvoiceHTML = (data: any) => {
    const productLines = data.productLines || [];
    
    return `
    <!DOCTYPE html>
    <html lang="de">
    <head>
      <meta charset="UTF-8">
      <title>Rechnung ${data.invoiceNumber}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        @page { size: A4; margin: 15mm; }
        body { font-family: Arial, sans-serif; font-size: 10pt; color: #000; max-width: 210mm; margin: 0 auto; padding: 15mm; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; padding-bottom: 15px; border-bottom: 2px solid #000; }
        .logo-title { font-size: 16pt; font-weight: bold; letter-spacing: 1px; }
        .logo-subtitle { font-size: 9pt; color: #333; margin-top: 2px; }
        .sender-line { font-size: 8pt; color: #666; margin: 15px 0 10px 0; border-bottom: 1px solid #ccc; padding-bottom: 3px; }
        .address-block { display: flex; justify-content: space-between; margin-bottom: 20px; }
        .customer-address { width: 50%; }
        .customer-address p { margin: 2px 0; font-size: 10pt; }
        .invoice-meta { width: 45%; text-align: right; font-size: 9pt; }
        .invoice-meta-row { display: flex; justify-content: space-between; margin: 3px 0; }
        .invoice-meta-label { color: #666; }
        .invoice-title { font-size: 18pt; font-weight: bold; margin: 20px 0 10px 0; }
        .delivery-info { font-size: 9pt; margin-bottom: 15px; color: #333; }
        .data-source { font-size: 8pt; color: #007bff; margin-bottom: 10px; padding: 5px 10px; background: #f0f7ff; border-radius: 4px; display: inline-block; }
        .terms-note { font-size: 8pt; color: #666; margin-bottom: 15px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 15px; }
        th { background: #f0f0f0; border: 1px solid #ccc; padding: 6px 4px; text-align: left; font-size: 9pt; font-weight: bold; }
        th.amount { text-align: right; }
        td { border: 1px solid #ccc; padding: 5px 4px; font-size: 9pt; vertical-align: top; }
        td.amount { text-align: right; font-family: 'Courier New', monospace; }
        td.pos { text-align: center; width: 40px; }
        td.artnr { width: 80px; font-family: 'Courier New', monospace; }
        .subtotal-row { background: #f9f9f9; }
        .subtotal-row td { font-weight: bold; border-top: 2px solid #333; }
        .total-row { background: #e8e8e8; }
        .total-row td { font-weight: bold; font-size: 10pt; }
        .summary-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 15px; font-size: 9pt; }
        .stat-box { background: #f5f5f5; padding: 8px; border-radius: 4px; text-align: center; }
        .stat-value { font-size: 14pt; font-weight: bold; color: #1a365d; }
        .stat-label { color: #666; }
        .footer-bank { margin-top: 30px; padding-top: 15px; border-top: 1px solid #ccc; font-size: 7pt; color: #666; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
        .footer-bank-col p { margin: 1px 0; }
        .footer-legal { margin-top: 10px; font-size: 7pt; color: #666; text-align: center; }
        .page-info { text-align: right; font-size: 8pt; color: #666; margin-top: 10px; }
        @media print { body { padding: 0; } .no-print { display: none !important; } }
        .print-btn { background: #1a365d; color: white; border: none; padding: 10px 20px; cursor: pointer; border-radius: 4px; font-size: 12px; margin-bottom: 15px; }
        .print-btn:hover { background: #2c5282; }
      </style>
    </head>
    <body>
      <button class="print-btn no-print" onclick="window.print()">🖨️ Drucken / PDF speichern</button>
      
      <div class="header">
        <div>
          <div class="logo-title">R&amp;RIENSCH &amp; HELD</div>
          <div class="logo-subtitle">HAMBURG GmbH &amp; Co. KG gegründet 1845</div>
        </div>
      </div>

      <div class="sender-line">Riensch &amp; Held GmbH &amp; Co. KG | Hans-Duncker-Str. 1 | DE-21035 Hamburg</div>

      <div class="address-block">
        <div class="customer-address">
          <p><strong>${data.recipient?.name || '1-2-3 Filter GmbH'}</strong></p>
          <p>Hans-Duncker-Str. 1</p>
          <p>21035 Hamburg</p>
          <p>DE</p>
        </div>
        <div class="invoice-meta">
          <div class="invoice-meta-row"><span class="invoice-meta-label">Belegdatum:</span> <span>${format(new Date(data.generatedAt), 'dd.MM.yyyy', { locale: de })}</span></div>
          <div class="invoice-meta-row"><span class="invoice-meta-label">Kundennummer:</span> <span>32286</span></div>
          <div class="invoice-meta-row"><span class="invoice-meta-label">Externe Belegnr.:</span> <span>SENDCLOUD ${format(new Date(data.period.end), 'MMMM yyyy', { locale: de }).toUpperCase()}</span></div>
          <div class="invoice-meta-row"><span class="invoice-meta-label">Verkäufer:</span> <span>Christian Justus</span></div>
          <div class="invoice-meta-row"><span class="invoice-meta-label">E-Mail:</span> <span>e.justus@riensch.de</span></div>
        </div>
      </div>

      <div class="invoice-title">Rechnung ${data.invoiceNumber}</div>
      
      <div class="delivery-info">
        Abrechnungszeitraum: ${format(new Date(data.period.start), 'dd.MM.yyyy', { locale: de })} - ${format(new Date(data.period.end), 'dd.MM.yyyy', { locale: de })}
      </div>

      <div class="data-source">📦 Datenquelle: ${data.summary?.dataSource || 'SendCloud'} Versanddaten</div>

      <div class="summary-stats">
        <div class="stat-box">
          <div class="stat-value">${data.summary?.totalShipments || 0}</div>
          <div class="stat-label">Sendungen</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${data.summary?.totalPositions || productLines.length}</div>
          <div class="stat-label">Positionen</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">${data.summary?.totalProducts || 0}</div>
          <div class="stat-label">Artikel</div>
        </div>
        <div class="stat-box">
          <div class="stat-value">€${(data.summary?.netAmount || 0).toFixed(2).replace('.', ',')}</div>
          <div class="stat-label">Nettobetrag</div>
        </div>
      </div>

      <div class="terms-note">
        Wir bestätigen Ihnen, zu den Ihnen bekannten Verkaufsbedingungen MAT03 (http://www.riensch.de/impressum/) verkauft zu haben:
      </div>

      <table>
        <thead>
          <tr>
            <th class="pos">Pos.</th>
            <th>ArtNr.</th>
            <th>Artikelbezeichnung</th>
            <th class="amount">Menge</th>
            <th class="amount">Einh.</th>
            <th class="amount">Einzelpreis</th>
            <th class="amount">Gesamtpreis</th>
          </tr>
        </thead>
        <tbody>
          ${productLines.map((item: any, index: number) => {
            const unitPrice = item.unitPrice ?? 0;
            const customPrice = item.customPrice;
            const effectivePrice = customPrice !== null && customPrice !== undefined ? customPrice : unitPrice;
            const skuQuantity = item.skuQuantity ?? item.quantity ?? 0;
            const totalQuantity = item.totalQuantity ?? 0;
            const unitCode = item.unitCode || 'STK';
            const totalPrice = item.totalPrice ?? (totalQuantity * effectivePrice);
            const isCustom = customPrice !== null && customPrice !== undefined;
            const labelCount = item.labelCount ?? 0;
            return `
            <tr${isCustom ? ' style="background: #fff8f0;"' : ''}>
              <td class="pos">${String((index + 1) * 10).padStart(3, '0')}</td>
              <td class="artnr">${item.articleNumber || 'N/A'}</td>
              <td>${item.productName || 'Unbekanntes Produkt'}${isCustom ? '<br/><small style="color:#e67e22; font-weight:bold;">🏷️ Individueller Festpreis</small>' : ''}${labelCount > 0 ? `<br/><small style="color:#666">📦 ${labelCount} Label(s)</small>` : ''}</td>
              <td class="amount">${totalQuantity}</td>
              <td class="amount">${unitCode}</td>
              <td class="amount"${isCustom ? ' style="color:#e67e22; font-weight:bold;"' : ''}>${effectivePrice.toFixed(2).replace('.', ',')} €</td>
              <td class="amount">${totalPrice.toFixed(2).replace('.', ',')} €</td>
            </tr>
          `}).join('')}
          <tr class="subtotal-row">
            <td colspan="6" style="text-align: right;">Nettobetrag:</td>
            <td class="amount">${(data.summary?.netAmount ?? 0).toFixed(2).replace('.', ',')} €</td>
          </tr>
          <tr class="total-row">
            <td colspan="6" style="text-align: right;"><strong>GESAMTBETRAG EUR</strong></td>
            <td class="amount"><strong>${(data.summary?.netAmount ?? 0).toFixed(2).replace('.', ',')}</strong></td>
          </tr>
        </tbody>
      </table>

      <div class="page-info">Seite 1 von 1</div>

      <div class="footer-bank">
        <div class="footer-bank-col">
          <p><strong>Riensch &amp; Held GmbH &amp; Co. KG</strong></p>
          <p>Hans-Duncker-Straße 1</p>
          <p>D-21035 Hamburg</p>
          <p>Tel. +49 (0) 40 734 24-0</p>
        </div>
        <div class="footer-bank-col">
          <p><strong>Deutsche Bank</strong></p>
          <p>IBAN: DE11 2007 0000 0550 0871 00</p>
          <p>BIC: DEUTDEHH</p>
        </div>
        <div class="footer-bank-col">
          <p><strong>Commerzbank</strong></p>
          <p>IBAN: DE10 2004 0000 0261 8866 00</p>
          <p>BIC: COBADEFF</p>
        </div>
        <div class="footer-bank-col">
          <p><strong>Hamburger Sparkasse</strong></p>
          <p>IBAN: DE86 2005 0550 1397 1228 52</p>
          <p>BIC: HASPDEHH</p>
        </div>
      </div>

      <div class="footer-legal">
        <p>Geschäftsführer: Dipl.-Kfm. Christian Justus, Per Jakob Justus, Dipl.-Kfm. Markus von Ludowig</p>
        <p>Sitz der Gesellschaft: Hamburg | Amtsgericht: Hamburg | KG: HRA 41411 | GmbH: HRB 10624</p>
        <p>USt.-Identnr. DE 11 79 96 03 3 | St.-Nr.: 44 / 654 / 00574</p>
      </div>
    </body>
    </html>
  `;
  };

  const applyQuickRange = (range: typeof QUICK_RANGES[0]) => {
    const { start, end } = range.getValue();
    setDateFrom(start);
    setDateTo(end);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      draft: 'secondary',
      generated: 'outline',
      sent: 'default',
    };
    return <Badge variant={variants[status] || 'secondary'}>{status}</Badge>;
  };

  return (
    <Tabs defaultValue="generate" className="space-y-6">
      <TabsList>
        <TabsTrigger value="generate" className="gap-2">
          <FileText className="h-4 w-4" />
          Rechnung erstellen
        </TabsTrigger>
        <TabsTrigger value="history" className="gap-2">
          <History className="h-4 w-4" />
          Rechnungsverlauf
        </TabsTrigger>
      </TabsList>

      <TabsContent value="generate" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Tochterunternehmen-Abrechnung
            </CardTitle>
            <CardDescription>
              Rechnungen basierend auf SendCloud-Versanddaten mit RAG-Preisliste
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {dateError && (
              <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">{dateError}</span>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Tochterunternehmen</Label>
                <Select value={selectedSubsidiary} onValueChange={setSelectedSubsidiary}>
                  <SelectTrigger>
                    <SelectValue placeholder="Wählen..." />
                  </SelectTrigger>
                  <SelectContent>
                    {SUBSIDIARIES.map(sub => (
                      <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Von</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", dateError && "border-destructive")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {format(dateFrom, "dd.MM.yyyy", { locale: de })}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={dateFrom} onSelect={(d) => d && setDateFrom(d)} locale={de} />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-2">
                <Label>Bis</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", dateError && "border-destructive")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {format(dateTo, "dd.MM.yyyy", { locale: de })}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={dateTo} onSelect={(d) => d && setDateTo(d)} locale={de} />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_RANGES.map((range, idx) => (
                <Button key={idx} variant="outline" size="sm" onClick={() => applyQuickRange(range)}>
                  {range.label}
                </Button>
              ))}
            </div>

            {/* Email sending disabled - use PDF export instead */}

            <div className="flex gap-4 flex-wrap">
              <Button onClick={fetchDataForPeriod} disabled={loading || !!dateError}>
                <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
                {loading ? "Laden..." : "Daten abrufen"}
              </Button>
              <Button 
                variant="outline" 
                onClick={async () => {
                  try {
                    toast({ title: "SendCloud synchronisieren...", description: "Bitte warten" });
                    const { error } = await supabase.functions.invoke('sendcloud-sync', { 
                      body: { action: 'sync_shipments' } 
                    });
                    if (error) throw error;
                    toast({ title: "Synchronisierung gestartet", description: "Bitte in 30 Sekunden erneut laden" });
                  } catch (e) {
                    console.error('SendCloud sync error:', e);
                    toast({ title: "Fehler", description: "SendCloud-Sync fehlgeschlagen", variant: "destructive" });
                  }
                }}
              >
                <Truck className="h-4 w-4 mr-2" />
                SendCloud synchronisieren
              </Button>
              {invoiceSummary && (
                <Button onClick={generateInvoice} disabled={generating || !!dateError} variant="default">
                  <FileText className="h-4 w-4 mr-2" />
                  {generating ? "Erstelle..." : "Rechnung generieren"}
                </Button>
              )}
            </div>
            
            {/* Debug Info: Pricing Catalog Status */}
            <div className="text-xs text-muted-foreground p-2 bg-muted/30 rounded">
              Preiskatalog: {pricingCatalog.size} Einträge geladen
            </div>
          </CardContent>
        </Card>

        {invoiceSummary && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <Truck className="h-8 w-8 text-blue-500" />
                    <div>
                      <p className="text-sm text-muted-foreground">Sendungen</p>
                      <p className="text-2xl font-bold">{invoiceSummary.totalShipments}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <Package className="h-8 w-8 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Positionen</p>
                      <p className="text-2xl font-bold">{invoiceSummary.productLines.length}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <Euro className="h-8 w-8 text-primary" />
                    <div>
                      <p className="text-sm text-muted-foreground">Gesamtbetrag</p>
                      <p className="text-2xl font-bold text-primary">€{invoiceSummary.netAmount.toFixed(2)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Gap Warnings */}
            {invoiceSummary.gapWarnings.length > 0 && (
              <Card className="border-yellow-500/50 bg-yellow-50/50 dark:bg-yellow-950/20">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
                    <AlertTriangle className="h-5 w-5" />
                    Lücken erkannt ({invoiceSummary.gapWarnings.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-1 text-sm">
                    {invoiceSummary.gapWarnings.map((warning, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-yellow-700 dark:text-yellow-400">
                        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                        <span>{warning.message}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Versandte Produkte (nur mit SendCloud-Etiketten)</CardTitle>
                    <CardDescription>
                      {format(invoiceSummary.periodStart, "dd.MM.yyyy", { locale: de })} - {format(invoiceSummary.periodEnd, "dd.MM.yyyy", { locale: de })} | Datenquelle: {invoiceSummary.dataSource}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {Object.keys(customPrices).length > 0 && (
                      <>
                        <Badge variant="outline" className="gap-1 border-orange-500 text-orange-600">
                          <Tag className="h-3 w-3" />
                          {Object.keys(customPrices).length} Festpreise
                        </Badge>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={clearAllCustomPrices}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          title="Alle individuellen Festpreise entfernen"
                        >
                          <X className="h-4 w-4 mr-1" />
                          Alle Festpreise löschen
                        </Button>
                      </>
                    )}
                    <Badge variant={invoiceSummary.dataSource === 'SendCloud' ? 'default' : 'secondary'}>
                      <Truck className="h-3 w-3 mr-1" />
                      {invoiceSummary.dataSource}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Art.-Nr.</TableHead>
                      <TableHead>Bezeichnung</TableHead>
                      <TableHead className="text-right" title="Anzahl Labels × SKU-Menge je Label">Labels × Menge</TableHead>
                      <TableHead className="text-right">Einheit</TableHead>
                      <TableHead className="text-right" title="Gesamtmenge = Summe aller SKU-Mengen">Gesamt</TableHead>
                      <TableHead className="text-right">Einzelpreis</TableHead>
                      <TableHead className="text-right">Gesamtpreis</TableHead>
                      <TableHead className="text-center">Labels</TableHead>
                      <TableHead className="text-center">Preis bearbeiten</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoiceSummary.productLines.slice(0, 50).map((product) => {
                      const hasMissingPrice = product.unitPrice === 0 && product.customPrice === null;
                      return (
                      <TableRow 
                        key={product.rawArticleNumber} 
                        className={cn(
                          product.customPrice !== null && 'bg-orange-50 dark:bg-orange-950/20',
                          hasMissingPrice && 'bg-red-50 dark:bg-red-950/20'
                        )}
                      >
                        <TableCell className="font-mono">
                          {product.articleNumber}
                          {hasMissingPrice && (
                            <Badge variant="destructive" className="ml-2 text-xs">
                              <AlertCircle className="h-2.5 w-2.5 mr-1" />
                              Preis fehlt
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {product.productName}
                          {product.customPrice !== null && (
                            <Badge variant="outline" className="ml-2 text-xs border-orange-500 text-orange-600">
                              <Tag className="h-2.5 w-2.5 mr-1" />
                              Festpreis
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium">{product.labelCount} × {product.skuQuantity}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline" className="font-mono">
                            {product.unitCode}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">{product.totalQuantity}</TableCell>
                        <TableCell className={cn("text-right font-mono", hasMissingPrice && "text-red-600 font-bold")}>
                          {editingPrice === product.rawArticleNumber ? (
                            <div className="flex flex-col items-end gap-1">
                              <div className="flex items-center gap-1">
                                <span>€</span>
                                <Input 
                                  className="w-20 h-7 text-right" 
                                  value={tempPrice} 
                                  onChange={(e) => setTempPrice(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') saveCustomPrice(product.rawArticleNumber);
                                    if (e.key === 'Escape') setEditingPrice(null);
                                  }}
                                  autoFocus
                                />
                              </div>
                              {product.customPrice !== null && (
                                <span className="text-xs text-muted-foreground">
                                  Katalog: €{product.unitPrice.toFixed(2)}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-col items-end">
                              <span className={product.customPrice !== null ? 'text-orange-600 font-medium' : ''}>
                                €{(product.customPrice !== null ? product.customPrice : product.unitPrice).toFixed(2)}
                              </span>
                              {product.customPrice !== null && (
                                <span className="text-xs text-muted-foreground line-through">
                                  €{product.unitPrice.toFixed(2)}
                                </span>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono font-medium">€{product.totalPrice.toFixed(2)}</TableCell>
                        <TableCell className="text-center">
                          {product.labelCount > 0 ? (
                            <Badge variant="outline" className="gap-1">
                              <Truck className="h-3 w-3" />
                              {product.labelCount}
                            </Badge>
                          ) : '-'}
                        </TableCell>
                        <TableCell className="text-center">
                          {editingPrice === product.rawArticleNumber ? (
                            <div className="flex items-center gap-1 justify-center">
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => saveCustomPrice(product.rawArticleNumber)}>
                                <Check className="h-4 w-4 text-green-600" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingPrice(null)}>
                                <X className="h-4 w-4 text-red-600" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 justify-center">
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                className="h-7 w-7" 
                                onClick={() => startEditPrice(product.rawArticleNumber, product.customPrice ?? product.unitPrice)}
                                title="Individuellen Festpreis setzen"
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              {product.customPrice !== null && (
                                <Button 
                                  size="icon" 
                                  variant="ghost" 
                                  className="h-7 w-7 text-red-500 hover:text-red-700 hover:bg-red-50" 
                                  onClick={() => removeCustomPrice(product.rawArticleNumber)}
                                  title="Auf Katalogpreis zurücksetzen"
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                      );
                    })}
                    {invoiceSummary.productLines.length > 50 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground">
                          ... und {invoiceSummary.productLines.length - 50} weitere Positionen
                        </TableCell>
                      </TableRow>
                    )}
                    <TableRow className="bg-muted/50 font-bold">
                      <TableCell colSpan={4}>GESAMTBETRAG</TableCell>
                      <TableCell className="text-right font-mono">€{invoiceSummary.netAmount.toFixed(2)}</TableCell>
                      <TableCell colSpan={2}></TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
                
                <div className="mt-4 p-3 rounded-lg bg-muted/30 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-orange-500" />
                    <strong>Individueller Festpreis:</strong> Benutzerdefinierte Preise werden lokal gespeichert und nach einem Reload beibehalten. 
                    Sie beeinflussen NICHT den tatsächlichen Produktpreis im ERP oder Shop.
                  </p>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </TabsContent>

      <TabsContent value="history" className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Rechnungsverlauf
                </CardTitle>
                <CardDescription>Alle generierten Rechnungen</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={fetchInvoiceHistory} disabled={loadingHistory}>
                <RefreshCw className={cn("h-4 w-4 mr-2", loadingHistory && "animate-spin")} />
                Aktualisieren
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {storedInvoices.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>Keine Rechnungen gefunden</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rechnungsnummer</TableHead>
                    <TableHead>Tochterunternehmen</TableHead>
                    <TableHead>Zeitraum</TableHead>
                    <TableHead>Bestellungen</TableHead>
                    <TableHead>Nettobetrag</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Erstellt</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {storedInvoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-mono">{invoice.invoice_number}</TableCell>
                      <TableCell>{invoice.subsidiary_name}</TableCell>
                      <TableCell>
                        {format(new Date(invoice.period_start), 'dd.MM.yy', { locale: de })} - {format(new Date(invoice.period_end), 'dd.MM.yy', { locale: de })}
                      </TableCell>
                      <TableCell>{invoice.total_orders}</TableCell>
                      <TableCell className="font-mono">€{invoice.net_amount.toFixed(2)}</TableCell>
                      <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                      <TableCell>{format(new Date(invoice.created_at), 'dd.MM.yyyy HH:mm', { locale: de })}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
};
