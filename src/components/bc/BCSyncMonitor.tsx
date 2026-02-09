import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { 
  RefreshCw, 
  CheckCircle, 
  XCircle, 
  Clock, 
  TrendingUp,
  TrendingDown,
  Activity,
  Database,
  AlertTriangle,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface BCSync {
  id: string;
  entity_type: string;
  sync_type: string;
  status: string;
  records_synced: number;
  records_failed: number;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
  error_message: string | null;
  sync_details: any;
}

interface EntityStats {
  entity_type: string;
  total_syncs: number;
  success_count: number;
  failed_count: number;
  avg_duration: number;
  last_sync: string | null;
  total_records: number;
}

export default function BCSyncMonitor() {
  const [recentSyncs, setRecentSyncs] = useState<BCSync[]>([]);
  const [entityStats, setEntityStats] = useState<EntityStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSync, setExpandedSync] = useState<string | null>(null);

  useEffect(() => {
    fetchSyncData();

    // Real-time subscription
    const channel = supabase
      .channel('bc-sync-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bc_sync_logs'
        },
        () => {
          fetchSyncData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchSyncData = async () => {
    try {
      // Fetch recent syncs
      const { data: syncs, error: syncsError } = await supabase
        .from("bc_sync_logs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(20);

      if (syncsError) throw syncsError;

      // Calculate entity statistics
      if (syncs) {
        const stats = calculateEntityStats(syncs);
        setEntityStats(stats);
      }

      setRecentSyncs(syncs || []);
    } catch (error) {
      console.error("Error fetching sync data:", error);
    } finally {
      setLoading(false);
    }
  };

  const calculateEntityStats = (syncs: BCSync[]): EntityStats[] => {
    const statsMap = new Map<string, EntityStats>();

    syncs.forEach(sync => {
      const existing = statsMap.get(sync.entity_type) || {
        entity_type: sync.entity_type,
        total_syncs: 0,
        success_count: 0,
        failed_count: 0,
        avg_duration: 0,
        last_sync: null,
        total_records: 0,
      };

      existing.total_syncs++;
      if (sync.status === 'completed') existing.success_count++;
      if (sync.status === 'failed') existing.failed_count++;
      existing.total_records += sync.records_synced;
      
      if (!existing.last_sync || new Date(sync.started_at) > new Date(existing.last_sync)) {
        existing.last_sync = sync.started_at;
      }

      statsMap.set(sync.entity_type, existing);
    });

    // Calculate average durations
    statsMap.forEach((stats, entityType) => {
      const completedSyncs = syncs.filter(
        s => s.entity_type === entityType && s.duration_seconds
      );
      if (completedSyncs.length > 0) {
        stats.avg_duration = completedSyncs.reduce(
          (sum, s) => sum + (s.duration_seconds || 0), 0
        ) / completedSyncs.length;
      }
    });

    return Array.from(statsMap.values());
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case "failed":
        return <XCircle className="h-4 w-4 text-red-600" />;
      case "running":
        return <RefreshCw className="h-4 w-4 text-blue-600 animate-spin" />;
      default:
        return <Clock className="h-4 w-4 text-gray-600" />;
    }
  };

  const getEntityLabel = (entityType: string) => {
    const labels: Record<string, string> = {
      products: "Produkte",
      orders: "Bestellungen",
      inventory: "Lagerbestände",
      "product-units": "Artikeleinheiten",
      expenses: "Reisekosten",
    };
    return labels[entityType] || entityType;
  };

  const getSuccessRate = (stats: EntityStats) => {
    if (stats.total_syncs === 0) return 0;
    return (stats.success_count / stats.total_syncs) * 100;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-8">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Entity Statistics Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {entityStats.map((stats) => {
          const successRate = getSuccessRate(stats);
          return (
            <Card key={stats.entity_type}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {getEntityLabel(stats.entity_type)}
                  </CardTitle>
                  <Database className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Erfolgsrate</span>
                    <span className="font-medium">{successRate.toFixed(1)}%</span>
                  </div>
                  <Progress value={successRate} className="h-2" />
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-muted-foreground">Synchronisiert</div>
                    <div className="font-semibold text-green-600">
                      {stats.total_records.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Durchschnitt</div>
                    <div className="font-semibold">
                      {stats.avg_duration > 0 
                        ? `${stats.avg_duration.toFixed(1)}s` 
                        : "N/A"}
                    </div>
                  </div>
                </div>

                {stats.last_sync && (
                  <div className="text-xs text-muted-foreground pt-2 border-t">
                    Letzte Sync: {format(new Date(stats.last_sync), "PPp", { locale: de })}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Syncs Detailed List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Synchronisationsverlauf
          </CardTitle>
          <CardDescription>
            Detaillierte Ansicht aller BC Sync-Vorgänge
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {recentSyncs.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Noch keine Synchronisationen durchgeführt
              </p>
            ) : (
              recentSyncs.map((sync) => (
                <Collapsible
                  key={sync.id}
                  open={expandedSync === sync.id}
                  onOpenChange={(open) => setExpandedSync(open ? sync.id : null)}
                >
                  <div className="border rounded-lg">
                    <CollapsibleTrigger asChild>
                      <Button
                        variant="ghost"
                        className="w-full justify-between p-4 h-auto hover:bg-muted/50"
                      >
                        <div className="flex items-center gap-4 flex-1">
                          {getStatusIcon(sync.status)}
                          <div className="text-left flex-1">
                            <div className="font-medium">
                              {getEntityLabel(sync.entity_type)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {format(new Date(sync.started_at), "PPp", { locale: de })}
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <div className="text-sm font-medium text-green-600">
                                {sync.records_synced} erfolgreich
                              </div>
                              {sync.records_failed > 0 && (
                                <div className="text-sm font-medium text-red-600">
                                  {sync.records_failed} fehlgeschlagen
                                </div>
                              )}
                            </div>
                            <Badge variant={
                              sync.status === "completed" ? "default" : 
                              sync.status === "failed" ? "destructive" : 
                              "secondary"
                            }>
                              {sync.status === "completed" ? "Abgeschlossen" : 
                               sync.status === "failed" ? "Fehler" : 
                               "Läuft..."}
                            </Badge>
                          </div>
                        </div>
                        {expandedSync === sync.id ? (
                          <ChevronUp className="h-4 w-4 ml-2" />
                        ) : (
                          <ChevronDown className="h-4 w-4 ml-2" />
                        )}
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="px-4 pb-4">
                      <div className="grid gap-3 pt-3 border-t">
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Sync-Typ:</span>
                            <span className="ml-2 font-medium capitalize">{sync.sync_type}</span>
                          </div>
                          {sync.duration_seconds && (
                            <div>
                              <span className="text-muted-foreground">Dauer:</span>
                              <span className="ml-2 font-medium">{sync.duration_seconds}s</span>
                            </div>
                          )}
                          {sync.completed_at && (
                            <div>
                              <span className="text-muted-foreground">Beendet:</span>
                              <span className="ml-2 font-medium">
                                {format(new Date(sync.completed_at), "PPp", { locale: de })}
                              </span>
                            </div>
                          )}
                        </div>

                        {sync.error_message && (
                          <div className="bg-destructive/10 border border-destructive/30 rounded-md p-3">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="h-4 w-4 text-destructive mt-0.5" />
                              <div className="flex-1">
                                <div className="font-semibold text-sm text-destructive mb-1">
                                  Fehlermeldung
                                </div>
                                <div className="text-sm font-mono text-destructive/80">
                                  {sync.error_message}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {sync.sync_details && (
                          <div className="bg-muted rounded-md p-3">
                            <div className="font-semibold text-sm mb-2">Sync Details</div>
                            <pre className="text-xs overflow-auto max-h-40">
                              {JSON.stringify(sync.sync_details, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
