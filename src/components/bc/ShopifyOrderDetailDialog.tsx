import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AlertCircle, CheckCircle, Clock, ExternalLink, Package, User, MapPin, Calendar, CreditCard, Box, Sparkles, Code2 } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

interface OrderLineItem {
  id: string;
  title: string;
  quantity: number;
  price: string;
  sku?: string;
  variant_title?: string;
  grams?: number;
}

interface ProductUnit {
  unit_code: string;
  quantity_per_unit: number;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  weight_g: number;
  gtin: string;
  packaging_description: string;
}

interface Address {
  first_name?: string;
  last_name?: string;
  address1?: string;
  address2?: string;
  city?: string;
  province?: string;
  zip?: string;
  country?: string;
  phone?: string;
  company?: string;
}

interface ShopifyOrderDetail {
  id: string;
  shopify_order_id: string;
  order_number: string;
  customer_name: string;
  email: string;
  phone: string;
  total_price: number;
  currency: string;
  order_date: string;
  bc_sync_status: string;
  bc_sync_attempts: number;
  bc_sync_error: string | null;
  bc_order_number: string | null;
  last_bc_sync_attempt: string | null;
  financial_status: string;
  fulfillment_status: string;
  line_items: OrderLineItem[];
  shipping_address: Address;
  billing_address: Address;
  customer_address?: any;
  store_id?: string;
}

interface ShopifyOrderDetailDialogProps {
  order: ShopifyOrderDetail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ShopifyOrderDetailDialog = ({ order, open, onOpenChange }: ShopifyOrderDetailDialogProps) => {
  const [productUnits, setProductUnits] = useState<Record<string, ProductUnit[]>>({});

  useEffect(() => {
    if (!order || !open) return;

    const fetchProductUnits = async () => {
      const skus = order.line_items
        ?.map(item => item.sku)
        .filter(Boolean) || [];

      if (skus.length === 0) return;

      const { data, error } = await supabase
        .from('product_units')
        .select('*')
        .in('article_number', skus)
        .eq('is_active', true)
        .order('unit_code', { ascending: true });

      if (error) {
        console.error('Error fetching product units:', error);
        return;
      }

      const unitsBySku: Record<string, ProductUnit[]> = {};
      data?.forEach(unit => {
        if (!unitsBySku[unit.article_number]) {
          unitsBySku[unit.article_number] = [];
        }
        unitsBySku[unit.article_number].push(unit);
      });

      setProductUnits(unitsBySku);
    };

    fetchProductUnits();
  }, [order, open]);

  if (!order) return null;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"><CheckCircle className="w-3 h-3 mr-1" />Erfolgreich</Badge>;
      case 'failed':
        return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" />Fehlgeschlagen</Badge>;
      default:
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" />Ausstehend</Badge>;
    }
  };

  const formatAddress = (address: Address | null) => {
    if (!address) return 'Nicht verfügbar';
    const parts = [
      address.company,
      `${address.first_name || ''} ${address.last_name || ''}`.trim(),
      address.address1,
      address.address2,
      `${address.zip || ''} ${address.city || ''}`.trim(),
      address.province,
      address.country
    ].filter(Boolean);
    return parts.join(', ');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Bestellung #{order.order_number}
            <a
              href={`https://admin.shopify.com/store/finum-shop-europe/orders/${order.shopify_order_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
              title="Bestellung in Shopify anzeigen (Finum Shop Europe)"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          </DialogTitle>
          <DialogDescription>
            Bestelldatum: {format(new Date(order.order_date), 'dd. MMMM yyyy, HH:mm', { locale: de })} Uhr
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[calc(90vh-120px)] pr-4">
          <div className="space-y-6">
            {/* BC Sync Status */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Business Central Übertragung
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  {getStatusBadge(order.bc_sync_status)}
                </div>
                {order.bc_order_number && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">BC-Auftragsnummer:</span>
                    <span className="font-mono text-sm font-medium">{order.bc_order_number}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Übertragungsversuche:</span>
                  <span className="text-sm">{order.bc_sync_attempts}</span>
                </div>
                {order.last_bc_sync_attempt && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Letzter Versuch:</span>
                    <span className="text-sm">{format(new Date(order.last_bc_sync_attempt), 'dd.MM.yyyy HH:mm', { locale: de })}</span>
                  </div>
                )}
                {order.bc_sync_error && (
                  <div className="rounded-md bg-destructive/10 p-3 mt-2">
                    <div className="flex gap-2">
                      <AlertCircle className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-destructive">Fehler bei der Übertragung</p>
                        <p className="text-xs text-destructive/80 mt-1">{order.bc_sync_error}</p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Customer Information */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Kundendaten
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Name</p>
                    <p className="text-sm font-medium">{order.customer_name || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">E-Mail</p>
                    <p className="text-sm font-medium">{order.email || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Telefon</p>
                    <p className="text-sm font-medium">{order.phone || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Zahlungsstatus</p>
                    <Badge variant="outline" className="mt-1">
                      <CreditCard className="w-3 h-3 mr-1" />
                      {order.financial_status || 'N/A'}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Addresses */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Lieferadresse
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm whitespace-pre-line">
                    {formatAddress(order.shipping_address)}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Rechnungsadresse
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm whitespace-pre-line">
                    {formatAddress(order.billing_address)}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Line Items */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Bestellpositionen</CardTitle>
                <CardDescription>
                  {order.line_items?.length || 0} Position(en)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Artikel</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Variante</TableHead>
                        <TableHead className="text-right">Menge</TableHead>
                        <TableHead className="text-right">Einzelpreis</TableHead>
                        <TableHead className="text-right">Gesamt</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {order.line_items?.map((item) => {
                        const units = item.sku ? productUnits[item.sku] : null;
                        return (
                          <>
                            <TableRow key={item.id}>
                              <TableCell className="font-medium">{item.title}</TableCell>
                              <TableCell className="font-mono text-xs">{item.sku || '-'}</TableCell>
                              <TableCell className="text-sm">{item.variant_title || '-'}</TableCell>
                              <TableCell className="text-right">{item.quantity}</TableCell>
                              <TableCell className="text-right">
                                {new Intl.NumberFormat('de-DE', {
                                  style: 'currency',
                                  currency: order.currency
                                }).format(Number(item.price))}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                {new Intl.NumberFormat('de-DE', {
                                  style: 'currency',
                                  currency: order.currency
                                }).format(Number(item.price) * item.quantity)}
                              </TableCell>
                            </TableRow>
                            {units && units.length > 0 && (
                              <TableRow key={`${item.id}-units`} className="bg-muted/50">
                                <TableCell colSpan={6} className="py-2">
                                  <div className="flex items-start gap-2 text-xs">
                                    <Box className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                      <p className="font-medium text-muted-foreground">Verfügbare Verpackungsgrößen:</p>
                                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                        {units.map((unit) => (
                                          <div key={unit.unit_code} className="rounded-md border bg-background p-2 space-y-1">
                                            <div className="flex items-center gap-2">
                                              <Badge variant="outline" className="text-xs">
                                                {unit.unit_code}
                                              </Badge>
                                              <span className="text-xs font-medium">{unit.packaging_description}</span>
                                            </div>
                                            <div className="space-y-0.5 text-xs text-muted-foreground">
                                              <div>Menge: {unit.quantity_per_unit} Stück/Einheit</div>
                                              <div>Maße: {unit.length_cm} × {unit.width_cm} × {unit.height_cm} cm</div>
                                              <div>Gewicht: {(unit.weight_g / 1000).toFixed(2)} kg</div>
                                              <div className="font-mono">GTIN: {unit.gtin}</div>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </>
                        );
                      })}
                      <TableRow>
                        <TableCell colSpan={5} className="text-right font-semibold">
                          Gesamtsumme:
                        </TableCell>
                        <TableCell className="text-right font-bold text-lg">
                          {new Intl.NumberFormat('de-DE', {
                            style: 'currency',
                            currency: order.currency
                          }).format(Number(order.total_price))}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            {/* Order Status */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  Bestellstatus
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Erfüllungsstatus</p>
                    <Badge variant="outline">{order.fulfillment_status || 'Offen'}</Badge>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Shopify Order ID</p>
                    <p className="text-xs font-mono">{order.shopify_order_id}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* AI Transformation Details */}
            <Card className="border-primary/20">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  AI-Transformation für Business Central
                </CardTitle>
                <CardDescription>
                  Details zur Datenkonvertierung durch den KI-Agenten
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="shopify-data">
                    <AccordionTrigger>
                      <div className="flex items-center gap-2">
                        <Code2 className="w-4 h-4" />
                        <span>Original Shopify-Daten</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="rounded-md bg-muted p-4 overflow-auto max-h-96">
                        <pre className="text-xs font-mono whitespace-pre-wrap">
                          {JSON.stringify({
                            order_number: order.order_number,
                            shopify_order_id: order.shopify_order_id,
                            customer: {
                              name: order.customer_name,
                              email: order.email,
                              phone: order.phone,
                            },
                            financial_status: order.financial_status,
                            fulfillment_status: order.fulfillment_status,
                            total_price: order.total_price,
                            currency: order.currency,
                            order_date: order.order_date,
                            line_items: order.line_items,
                            shipping_address: order.shipping_address,
                            billing_address: order.billing_address,
                          }, null, 2)}
                        </pre>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="bc-transformation">
                    <AccordionTrigger>
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4" />
                        <span>BC-kompatible Transformation</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-3">
                        <div className="rounded-md bg-muted/50 p-3">
                          <p className="text-xs text-muted-foreground mb-2">
                            Der KI-Agent (Google Gemini 2.5 Flash) konvertiert die Shopify-Bestelldaten automatisch in ein Business Central-kompatibles Format:
                          </p>
                          <ul className="text-xs space-y-1 list-disc list-inside text-muted-foreground">
                            <li>Mapping von Shopify SKUs zu BC-Artikelnummern</li>
                            <li>Konvertierung der Adressformate</li>
                            <li>Anpassung der Mengeneinheiten und Preise</li>
                            <li>Generierung der BC-Debitorennummer</li>
                            <li>Erstellung von BC Sales Order Lines</li>
                          </ul>
                        </div>
                        
                        {order.bc_order_number ? (
                          <div className="rounded-md border bg-green-500/5 border-green-500/20 p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                              <span className="text-sm font-medium text-green-700 dark:text-green-400">
                                Transformation erfolgreich
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              BC-Auftrag erstellt: <span className="font-mono font-medium">{order.bc_order_number}</span>
                            </p>
                            {order.last_bc_sync_attempt && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Übertragen am: {format(new Date(order.last_bc_sync_attempt), 'dd.MM.yyyy HH:mm', { locale: de })} Uhr
                              </p>
                            )}
                          </div>
                        ) : order.bc_sync_status === 'pending' ? (
                          <div className="rounded-md border bg-yellow-500/5 border-yellow-500/20 p-3">
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                              <span className="text-sm font-medium text-yellow-700 dark:text-yellow-400">
                                Wartet auf Verarbeitung
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              Die Bestellung wird in Kürze durch den KI-Agenten verarbeitet und zu BC übertragen.
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-md border bg-destructive/5 border-destructive/20 p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <AlertCircle className="w-4 h-4 text-destructive" />
                              <span className="text-sm font-medium text-destructive">
                                Transformation fehlgeschlagen
                              </span>
                            </div>
                            {order.bc_sync_error && (
                              <p className="text-xs text-destructive/80">{order.bc_sync_error}</p>
                            )}
                            <p className="text-xs text-muted-foreground mt-2">
                              Versuche: {order.bc_sync_attempts}/3
                            </p>
                          </div>
                        )}

                        <div className="rounded-md bg-muted p-4 overflow-auto max-h-96">
                          <p className="text-xs font-medium mb-2">Erwartetes BC-Format (Beispiel):</p>
                          <pre className="text-xs font-mono whitespace-pre-wrap">
                            {JSON.stringify({
                              customer_no: "DE" + order.order_number.slice(0, 6),
                              document_type: "Order",
                              external_document_no: order.order_number,
                              order_date: new Date(order.order_date).toISOString().split('T')[0],
                              sell_to_customer_name: order.customer_name,
                              sell_to_address: order.billing_address?.address1,
                              sell_to_city: order.billing_address?.city,
                              sell_to_post_code: order.billing_address?.zip,
                              sell_to_country_region_code: order.billing_address?.country,
                              ship_to_name: order.shipping_address?.first_name + " " + order.shipping_address?.last_name,
                              ship_to_address: order.shipping_address?.address1,
                              ship_to_city: order.shipping_address?.city,
                              ship_to_post_code: order.shipping_address?.zip,
                              sales_lines: order.line_items?.map((item, idx) => ({
                                line_no: (idx + 1) * 10000,
                                type: "Item",
                                no: item.sku || "UNKNOWN",
                                quantity: item.quantity,
                                unit_price: parseFloat(item.price),
                              }))
                            }, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="ai-model">
                    <AccordionTrigger>
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4" />
                        <span>KI-Modell Details</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-3">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-sm text-muted-foreground mb-1">Modell</p>
                            <Badge variant="secondary">
                              <Sparkles className="w-3 h-3 mr-1" />
                              Google Gemini 2.5 Flash
                            </Badge>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground mb-1">Funktion</p>
                            <p className="text-sm font-medium">Shopify → BC Conversion</p>
                          </div>
                        </div>
                        <div className="rounded-md bg-muted/50 p-3">
                          <p className="text-xs font-medium mb-2">Verarbeitungsschritte:</p>
                          <ol className="text-xs space-y-1 list-decimal list-inside text-muted-foreground">
                            <li>Validierung der Shopify-Bestelldaten</li>
                            <li>Extraktion relevanter Kundeninformationen</li>
                            <li>SKU-zu-Artikelnummer Mapping aus Produktdatenbank</li>
                            <li>Adressvalidierung und -formatierung für BC</li>
                            <li>Generierung des BC Sales Order JSON</li>
                            <li>Übertragung via BC REST API</li>
                          </ol>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
