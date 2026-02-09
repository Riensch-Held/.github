import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Activity, CheckCircle, AlertCircle, Clock, Zap, TrendingUp } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";

interface SyncEvent {
  id: string;
  order_number: string;
  customer_name: string;
  bc_sync_status: string;
  bc_order_number: string | null;
  bc_sync_error: string | null;
  timestamp: string;
  old_status?: string;
}

interface RealtimePayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: any;
  old: any;
  table: string;
}

export const ShopifySyncMonitor = () => {
  const [recentEvents, setRecentEvents] = useState<SyncEvent[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [stats, setStats] = useState({
    totalToday: 0,
    successToday: 0,
    failedToday: 0,
    pendingNow: 0,
  });

  useEffect(() => {
    // Load initial stats
    loadInitialStats();

    // Setup realtime subscription
    console.log('🔌 Setting up Realtime subscription for shopify_orders...');
    
    const channel = supabase
      .channel('shopify-orders-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shopify_orders'
        },
        (payload: RealtimePayload) => {
          console.log('📦 Realtime event received:', payload.eventType, payload);
          handleRealtimeEvent(payload);
        }
      )
      .subscribe((status) => {
        console.log('🔗 Realtime subscription status:', status);
        if (status === 'SUBSCRIBED') {
          setIsConnected(true);
          toast.success('Real-time Monitor verbunden', {
            description: 'Live-Updates für Shopify-Bestellungen aktiviert',
            icon: <Zap className="w-4 h-4" />,
          });
        } else if (status === 'CLOSED') {
          setIsConnected(false);
          toast.error('Real-time Verbindung unterbrochen');
        }
      });

    return () => {
      console.log('🔌 Cleaning up Realtime subscription...');
      supabase.removeChannel(channel);
    };
  }, []);

  const loadInitialStats = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: todayOrders, error } = await supabase
        .from('shopify_orders')
        .select('bc_sync_status')
        .gte('order_date', today.toISOString());

      if (error) throw error;

      const total = todayOrders?.length || 0;
      const success = todayOrders?.filter(o => o.bc_sync_status === 'completed').length || 0;
      const failed = todayOrders?.filter(o => o.bc_sync_status === 'failed').length || 0;
      const pending = todayOrders?.filter(o => o.bc_sync_status === 'pending').length || 0;

      setStats({
        totalToday: total,
        successToday: success,
        failedToday: failed,
        pendingNow: pending,
      });
    } catch (error) {
      console.error('Error loading initial stats:', error);
    }
  };

  const handleRealtimeEvent = (payload: RealtimePayload) => {
    const { eventType, new: newRecord, old: oldRecord } = payload;

    // Update stats
    loadInitialStats();

    if (eventType === 'INSERT') {
      const event: SyncEvent = {
        id: newRecord.id,
        order_number: newRecord.order_number,
        customer_name: newRecord.customer_name,
        bc_sync_status: newRecord.bc_sync_status,
        bc_order_number: newRecord.bc_order_number,
        bc_sync_error: newRecord.bc_sync_error,
        timestamp: new Date().toISOString(),
      };

      setRecentEvents(prev => [event, ...prev].slice(0, 10));

      toast.info(`Neue Bestellung empfangen: #${newRecord.order_number}`, {
        description: `Kunde: ${newRecord.customer_name || 'N/A'}`,
        icon: <Activity className="w-4 h-4" />,
      });
    } else if (eventType === 'UPDATE') {
      const oldStatus = oldRecord?.bc_sync_status;
      const newStatus = newRecord.bc_sync_status;

      // Only process if status changed
      if (oldStatus !== newStatus) {
        const event: SyncEvent = {
          id: newRecord.id,
          order_number: newRecord.order_number,
          customer_name: newRecord.customer_name,
          bc_sync_status: newStatus,
          bc_order_number: newRecord.bc_order_number,
          bc_sync_error: newRecord.bc_sync_error,
          timestamp: new Date().toISOString(),
          old_status: oldStatus,
        };

        setRecentEvents(prev => [event, ...prev].slice(0, 10));

        // Show notification based on status
        if (newStatus === 'completed') {
          toast.success(`✓ Bestellung #${newRecord.order_number} erfolgreich übertragen`, {
            description: `BC-Auftrag: ${newRecord.bc_order_number}`,
            icon: <CheckCircle className="w-4 h-4" />,
          });
        } else if (newStatus === 'failed') {
          toast.error(`✗ Bestellung #${newRecord.order_number} fehlgeschlagen`, {
            description: newRecord.bc_sync_error || 'Unbekannter Fehler',
            icon: <AlertCircle className="w-4 h-4" />,
          });
        } else if (newStatus === 'pending' && oldStatus === 'failed') {
          toast.info(`🔄 Bestellung #${newRecord.order_number} wird erneut verarbeitet`, {
            icon: <Clock className="w-4 h-4" />,
          });
        }
      }
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <Badge className="bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
            <CheckCircle className="w-3 h-3 mr-1" />
            Erfolgreich
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="destructive">
            <AlertCircle className="w-3 h-3 mr-1" />
            Fehlgeschlagen
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            <Clock className="w-3 h-3 mr-1" />
            Ausstehend
          </Badge>
        );
    }
  };

  const getStatusChangeIndicator = (oldStatus: string | undefined, newStatus: string) => {
    if (!oldStatus) return null;
    
    return (
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span className="opacity-60">{oldStatus}</span>
        <span>→</span>
        <span className="font-medium">{newStatus}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Connection Status */}
      <Card className={isConnected ? 'border-green-500/20' : 'border-yellow-500/20'}>
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`} />
              <div>
                <p className="text-sm font-medium">
                  {isConnected ? 'Real-time Monitor aktiv' : 'Verbindung wird hergestellt...'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isConnected ? 'Live-Updates empfangen' : 'Bitte warten'}
                </p>
              </div>
            </div>
            <Badge variant={isConnected ? 'default' : 'secondary'}>
              <Zap className="w-3 h-3 mr-1" />
              WebSocket
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Today */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Heute Gesamt</CardDescription>
            <CardTitle className="text-2xl flex items-center gap-2">
              {stats.totalToday}
              <TrendingUp className="w-4 h-4 text-muted-foreground" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Erfolgreich</CardDescription>
            <CardTitle className="text-2xl text-green-600 dark:text-green-400">
              {stats.successToday}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Fehlgeschlagen</CardDescription>
            <CardTitle className="text-2xl text-destructive">
              {stats.failedToday}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Ausstehend</CardDescription>
            <CardTitle className="text-2xl text-yellow-600 dark:text-yellow-400">
              {stats.pendingNow}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Recent Events */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Live-Ereignisse
          </CardTitle>
          <CardDescription>
            Letzte Statusänderungen in Echtzeit
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentEvents.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Warte auf Ereignisse...</p>
              <p className="text-sm mt-2">
                Statusänderungen werden hier in Echtzeit angezeigt
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentEvents.map((event) => (
                <div
                  key={`${event.id}-${event.timestamp}`}
                  className="flex items-start justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">#{event.order_number}</span>
                      {event.old_status && getStatusChangeIndicator(event.old_status, event.bc_sync_status)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {event.customer_name || 'Kunde nicht verfügbar'}
                    </p>
                    {event.bc_order_number && (
                      <p className="text-xs font-mono text-muted-foreground">
                        BC: {event.bc_order_number}
                      </p>
                    )}
                    {event.bc_sync_error && (
                      <p className="text-xs text-destructive mt-1">
                        {event.bc_sync_error}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    {getStatusBadge(event.bc_sync_status)}
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(event.timestamp), 'HH:mm:ss', { locale: de })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
