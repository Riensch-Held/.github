import { useState, useEffect } from "react";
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
import { format, subMonths, startOfMonth, endOfMonth, subDays } from "date-fns";
import { de } from "date-fns/locale";
import { CalendarIcon, FileText, Building2, RefreshCw, Euro, Package, TrendingUp, History, Mail, Send, AlertCircle, Truck, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface SendCloudShipment {
  id: string;
  tracking_number: string | null;
  tracking_url: string | null;
  carrier_name: string | null;
  status: string | null;
  created_at: string;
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
  articleNumber: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  trackingNumbers?: string[];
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

// Parse SKU to extract 9-digit article number (for price lookup)
function parseShopifySKU(sku: string): { raw: string; formatted: string } | null {
  if (!sku) return null;
  const trimmed = sku.trim();
  
  // Format 1: "604207212 M" (9-digit + unit)
  const simpleFormat = trimmed.match(/^(\d{9})\s+[A-Za-z]+$/);
  if (simpleFormat) {
    const num = simpleFormat[1];
    return { 
      raw: num, 
      formatted: `${num.slice(2, 5)}.${num.slice(5, 7)}.${num.slice(7, 9)}` 
    };
  }
  
  // Format 2: "63/421.60.00 S" (German format) → reconstruct 9-digit
  const germanFormat = trimmed.match(/^(\d{2})\/(\d{3})\.(\d{2})\.(\d{2})/);
  if (germanFormat) {
    const raw = germanFormat[1] + germanFormat[2] + germanFormat[3] + germanFormat[4];
    return { 
      raw, 
      formatted: `${germanFormat[2]}.${germanFormat[3]}.${germanFormat[4]}` 
    };
  }
  
  // Format 3: "420.57.20" (dot format) - need prefix for 9-digit
  const dotFormat = trimmed.match(/^(\d{3})\.(\d{2})\.(\d{2})$/);
  if (dotFormat) {
    // Can't determine prefix, return formatted only
    return { 
      raw: `60${dotFormat[1]}${dotFormat[2]}${dotFormat[3]}`, // Assume 60 prefix
      formatted: `${dotFormat[1]}.${dotFormat[2]}.${dotFormat[3]}` 
    };
  }
  
  // Format 4: Pure 9-digit
  const pureNumber = trimmed.match(/^(\d{9})$/);
  if (pureNumber) {
    const num = pureNumber[1];
    return { 
      raw: num, 
      formatted: `${num.slice(2, 5)}.${num.slice(5, 7)}.${num.slice(7, 9)}` 
    };
  }
  
  return null;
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

  // Aggregate products from SendCloud parcel_items
  const aggregateFromSendCloud = (shipments: SendCloudShipment[]): ProductLineItem[] => {
    const productMap = new Map<string, ProductLineItem>();
    
    for (const shipment of shipments) {
      const items = shipment.parcel_items || [];
      const trackingNumber = shipment.tracking_number || '';
      
      for (const item of items) {
        const parsed = parseShopifySKU(item.sku);
        // Use raw 9-digit for price lookup, formatted for display
        const rawArticleNumber = parsed?.raw || null;
        const displayArticleNumber = parsed?.formatted || item.sku;
        const quantity = item.quantity || 1;
        
        // Price lookup with 9-digit article number
        const priceInfo = rawArticleNumber ? pricingCatalog.get(rawArticleNumber) : null;
        const unitPrice = priceInfo?.unit_price || parseFloat(item.value) || 0;
        const productName = priceInfo?.product_name || item.description || 'Unbekannt';
        
        // Use raw number as aggregation key for consistent matching
        const aggregationKey = rawArticleNumber || item.sku || 'unknown';
        
        if (productMap.has(aggregationKey)) {
          const existing = productMap.get(aggregationKey)!;
          existing.quantity += quantity;
          existing.totalPrice = existing.quantity * existing.unitPrice;
          if (trackingNumber && !existing.trackingNumbers?.includes(trackingNumber)) {
            existing.trackingNumbers = [...(existing.trackingNumbers || []), trackingNumber];
          }
        } else {
          productMap.set(aggregationKey, {
            articleNumber: displayArticleNumber, // Formatted for display
            productName,
            quantity,
            unitPrice,
            totalPrice: quantity * unitPrice,
            trackingNumbers: trackingNumber ? [trackingNumber] : [],
          });
        }
      }
    }
    
    return Array.from(productMap.values())
      .filter(p => p.quantity > 0 && p.articleNumber)
      .sort((a, b) => b.totalPrice - a.totalPrice);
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

      // Also fetch Shopify orders for comparison
      const { data: orders } = await supabase
        .from('shopify_orders')
        .select('id')
        .gte('order_date', periodStart)
        .lte('order_date', periodEnd);

      const totalShipments = shipments?.length || 0;
      const totalOrders = orders?.length || 0;
      const subsidiary = SUBSIDIARIES.find(s => s.id === selectedSubsidiary);

      let productLines: ProductLineItem[] = [];
      let dataSource: 'SendCloud' | 'Shopify' = 'SendCloud';

      if (shipments && shipments.length > 0) {
        // Map to our interface type
        const typedShipments: SendCloudShipment[] = shipments.map(s => ({
          id: s.id,
          tracking_number: s.tracking_number,
          tracking_url: s.tracking_url,
          carrier_name: s.carrier_name,
          status: s.status,
          created_at: s.created_at,
          parcel_items: Array.isArray(s.parcel_items) ? s.parcel_items as unknown as ParcelItem[] : [],
        }));
        productLines = aggregateFromSendCloud(typedShipments);
      } else {
        dataSource = 'Shopify';
        toast({
          title: "Hinweis",
          description: "Keine SendCloud-Daten gefunden. Bitte SendCloud synchronisieren.",
          variant: "destructive",
        });
      }

      const totalProducts = productLines.reduce((sum, p) => sum + p.quantity, 0);
      const grossRevenue = productLines.reduce((sum, p) => sum + p.totalPrice, 0);

      setInvoiceSummary({
        subsidiary: subsidiary?.name || '',
        periodStart: dateFrom,
        periodEnd: dateTo,
        totalOrders,
        totalShipments,
        totalProducts,
        grossRevenue,
        platformFees: 0,
        netAmount: grossRevenue,
        productLines,
        dataSource,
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
          ${productLines.map((item: any, index: number) => `
            <tr>
              <td class="pos">${String((index + 1) * 10).padStart(3, '0')}</td>
              <td class="artnr">${item.articleNumber}</td>
              <td>${item.productName}${item.trackingNumbers?.length > 0 ? `<br/><small style="color:#666">📦 ${item.trackingNumbers.length} Sendung${item.trackingNumbers.length > 1 ? 'en' : ''}</small>` : ''}</td>
              <td class="amount">${item.quantity}</td>
              <td class="amount">STK</td>
              <td class="amount">${item.unitPrice.toFixed(2).replace('.', ',')}</td>
              <td class="amount">${item.totalPrice.toFixed(2).replace('.', ',')}</td>
            </tr>
          `).join('')}
          <tr class="subtotal-row">
            <td colspan="6" style="text-align: right;">Nettobetrag:</td>
            <td class="amount">${data.summary.netAmount.toFixed(2).replace('.', ',')} €</td>
          </tr>
          <tr class="total-row">
            <td colspan="6" style="text-align: right;"><strong>GESAMTBETRAG EUR</strong></td>
            <td class="amount"><strong>${data.summary.netAmount.toFixed(2).replace('.', ',')}</strong></td>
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

            <div className="flex items-center gap-6 p-4 border rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <Switch id="send-email" checked={sendEmail} onCheckedChange={setSendEmail} />
                <Label htmlFor="send-email" className="flex items-center gap-2 cursor-pointer">
                  <Mail className="h-4 w-4" />
                  Per E-Mail versenden
                </Label>
              </div>
              {sendEmail && (
                <div className="flex-1">
                  <Input type="email" placeholder="E-Mail-Adresse" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} />
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <Button onClick={fetchDataForPeriod} disabled={loading || !!dateError}>
                <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} />
                {loading ? "Laden..." : "Daten abrufen"}
              </Button>
              {invoiceSummary && (
                <Button onClick={generateInvoice} disabled={generating || !!dateError} variant="default">
                  {sendEmail ? <Send className="h-4 w-4 mr-2" /> : <FileText className="h-4 w-4 mr-2" />}
                  {generating ? "Erstelle..." : sendEmail ? "Erstellen & Versenden" : "Rechnung generieren"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {invoiceSummary && (
          <>
            <div className="grid gap-4 md:grid-cols-5">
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
                      <p className="text-sm text-muted-foreground">Bestellungen</p>
                      <p className="text-2xl font-bold">{invoiceSummary.totalOrders}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <FileText className="h-8 w-8 text-muted-foreground" />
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
                    <TrendingUp className="h-8 w-8 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Artikel</p>
                      <p className="text-2xl font-bold">{invoiceSummary.totalProducts}</p>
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

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Versandte Produkte</CardTitle>
                    <CardDescription>
                      {format(invoiceSummary.periodStart, "dd.MM.yyyy", { locale: de })} - {format(invoiceSummary.periodEnd, "dd.MM.yyyy", { locale: de })} | Datenquelle: {invoiceSummary.dataSource}
                    </CardDescription>
                  </div>
                  <Badge variant={invoiceSummary.dataSource === 'SendCloud' ? 'default' : 'secondary'}>
                    <Truck className="h-3 w-3 mr-1" />
                    {invoiceSummary.dataSource}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Art.-Nr.</TableHead>
                      <TableHead>Bezeichnung</TableHead>
                      <TableHead className="text-right">Menge</TableHead>
                      <TableHead className="text-right">Einzelpreis</TableHead>
                      <TableHead className="text-right">Gesamtpreis</TableHead>
                      <TableHead className="text-center">Sendungen</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoiceSummary.productLines.slice(0, 30).map((product) => (
                      <TableRow key={product.articleNumber}>
                        <TableCell className="font-mono">{product.articleNumber}</TableCell>
                        <TableCell>{product.productName}</TableCell>
                        <TableCell className="text-right">{product.quantity}</TableCell>
                        <TableCell className="text-right font-mono">€{product.unitPrice.toFixed(2)}</TableCell>
                        <TableCell className="text-right font-mono font-medium">€{product.totalPrice.toFixed(2)}</TableCell>
                        <TableCell className="text-center">
                          {product.trackingNumbers?.length ? (
                            <Badge variant="outline" className="gap-1">
                              <Truck className="h-3 w-3" />
                              {product.trackingNumbers.length}
                            </Badge>
                          ) : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                    {invoiceSummary.productLines.length > 30 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          ... und {invoiceSummary.productLines.length - 30} weitere Positionen
                        </TableCell>
                      </TableRow>
                    )}
                    <TableRow className="bg-muted/50 font-bold">
                      <TableCell colSpan={4}>GESAMTBETRAG</TableCell>
                      <TableCell className="text-right font-mono">€{invoiceSummary.netAmount.toFixed(2)}</TableCell>
                      <TableCell></TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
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
