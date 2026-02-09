import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useShopifyOrders } from "@/hooks/useShopifyOrders";
import { RefreshCw, AlertCircle, CheckCircle, Clock, ExternalLink, Eye } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { ShopifyOrderDetailDialog } from "./ShopifyOrderDetailDialog";

export const ShopifyOrdersDashboard = () => {
  const { orders, loading, stats, refresh, getOrderById, retrySync } = useShopifyOrders(50);
  const [retrying, setRetrying] = useState<string | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const { toast } = useToast();

  const handleShowDetails = async (orderId: string) => {
    const result = await getOrderById(orderId);
    
    if (result.success && result.data) {
      setSelectedOrder(result.data);
      setDetailDialogOpen(true);
    } else {
      toast({
        title: "Fehler beim Laden",
        description: result.error?.message || "Unbekannter Fehler",
        variant: "destructive",
      });
    }
  };

  const handleRetry = async (orderId: string) => {
    setRetrying(orderId);
    try {
      toast({
        title: "Übertragung wird wiederholt",
        description: "Die Bestellung wird erneut zu Business Central übertragen...",
      });

      const result = await retrySync(orderId);

      if (result.success) {
        toast({
          title: "✓ Übertragung erfolgreich",
          description: `Bestellung(en) übertragen`,
        });
      } else {
        throw new Error(result.error?.message || 'Sync failed');
      }
    } catch (error: any) {
      console.error('Retry error:', error);
      toast({
        title: "✗ Übertragung fehlgeschlagen",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setRetrying(null);
    }
  };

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Shopify Bestellungen</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Übersicht und Verwaltung der Shopify-Bestellungen
          </p>
        </div>
        <Button onClick={refresh} disabled={loading} size="sm">
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Aktualisieren
        </Button>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Gesamt</CardDescription>
            <CardTitle className="text-3xl">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Ausstehend</CardDescription>
            <CardTitle className="text-3xl text-yellow-600 dark:text-yellow-400">{stats.pending}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Erfolgreich</CardDescription>
            <CardTitle className="text-3xl text-green-600 dark:text-green-400">{stats.completed}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Fehlgeschlagen</CardDescription>
            <CardTitle className="text-3xl text-destructive">{stats.failed}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bestellungsübersicht</CardTitle>
          <CardDescription>
            Alle Shopify-Bestellungen und deren Synchronisierungsstatus mit Business Central
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bestellnummer</TableHead>
                  <TableHead>Kunde</TableHead>
                  <TableHead>Datum</TableHead>
                  <TableHead>Betrag</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>BC-Auftrag</TableHead>
                  <TableHead>Versuche</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Lädt Bestellungen...
                    </TableCell>
                  </TableRow>
                ) : orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Keine Bestellungen gefunden
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">
                        <a
                          href={`https://admin.shopify.com/store/finum-b2b-europe/orders/${order.shopify_order_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-primary hover:underline"
                          title="Bestellung in Shopify anzeigen (Finum Shop Europe)"
                        >
                          #{order.order_number}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="font-medium">{order.customer_name || 'N/A'}</div>
                          <div className="text-xs text-muted-foreground">{order.email}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {format(new Date(order.order_date), 'dd.MM.yyyy HH:mm', { locale: de })}
                      </TableCell>
                      <TableCell>
                        {new Intl.NumberFormat('de-DE', {
                          style: 'currency',
                          currency: order.currency
                        }).format(Number(order.total_price))}
                      </TableCell>
                      <TableCell>{getStatusBadge(order.bc_sync_status)}</TableCell>
                      <TableCell>
                        {order.bc_order_number ? (
                          <span className="font-mono text-sm">{order.bc_order_number}</span>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{order.bc_sync_attempts}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleShowDetails(order.id)}
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            Details
                          </Button>
                          {order.bc_sync_status === 'failed' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRetry(order.id)}
                              disabled={retrying === order.id}
                            >
                              {retrying === order.id ? (
                                <>
                                  <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                                  Läuft...
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="w-3 h-3 mr-1" />
                                  Wiederholen
                                </>
                              )}
                            </Button>
                          )}
                          {order.bc_sync_error && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                toast({
                                  title: "Fehlermeldung",
                                  description: order.bc_sync_error,
                                  variant: "destructive",
                                });
                              }}
                            >
                              <AlertCircle className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <ShopifyOrderDetailDialog
        order={selectedOrder}
        open={detailDialogOpen}
        onOpenChange={setDetailDialogOpen}
      />
    </div>
  );
};
