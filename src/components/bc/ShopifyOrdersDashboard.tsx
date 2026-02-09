import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { RefreshCw, AlertCircle, CheckCircle, Clock, ExternalLink, Eye } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { ShopifyOrderDetailDialog } from "./ShopifyOrderDetailDialog";

interface ShopifyOrder {
  id: string;
  shopify_order_id: string;
  order_number: string;
  customer_name: string;
  email: string;
  total_price: number;
  currency: string;
  order_date: string;
  bc_sync_status: string;
  bc_sync_attempts: number;
  bc_sync_error: string | null;
  bc_order_number: string | null;
  last_bc_sync_attempt: string | null;
}

export const ShopifyOrdersDashboard = () => {
  const [orders, setOrders] = useState<ShopifyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const { toast } = useToast();

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('shopify_orders')
        .select('*')
        .order('order_date', { ascending: false })
        .limit(50);

      if (error) throw error;
      setOrders(data || []);
    } catch (error: any) {
      console.error('Error fetching orders:', error);
      toast({
        title: "Fehler beim Laden",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleShowDetails = async (orderId: string) => {
    try {
      const { data, error } = await supabase
        .from('shopify_orders')
        .select('*')
        .eq('id', orderId)
        .single();

      if (error) throw error;
      setSelectedOrder(data);
      setDetailDialogOpen(true);
    } catch (error: any) {
      console.error('Error fetching order details:', error);
      toast({
        title: "Fehler beim Laden",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchOrders();

    // Real-time subscription
    const channel = supabase
      .channel('shopify-orders-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shopify_orders'
        },
        () => {
          fetchOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleRetry = async (orderId: string) => {
    setRetrying(orderId);
    try {
      toast({
        title: "Übertragung wird wiederholt",
        description: "Die Bestellung wird erneut zu Business Central übertragen...",
      });

      // Reset status to pending
      await supabase
        .from('shopify_orders')
        .update({ 
          bc_sync_status: 'pending',
          bc_sync_error: null
        })
        .eq('id', orderId);

      // Trigger processing
      const { data, error } = await supabase.functions.invoke('process-shopify-orders-to-bc', {
        body: { processAll: false }
      });

      if (error) throw error;

      toast({
        title: "✓ Übertragung erfolgreich",
        description: `${data.successful} Bestellung(en) übertragen`,
      });

      await fetchOrders();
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

  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.bc_sync_status === 'pending').length,
    completed: orders.filter(o => o.bc_sync_status === 'completed').length,
    failed: orders.filter(o => o.bc_sync_status === 'failed').length,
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
        <Button onClick={fetchOrders} disabled={loading} size="sm">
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
                          href={`https://admin.shopify.com/store/finum-shop-europe/orders/${order.shopify_order_id}`}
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
