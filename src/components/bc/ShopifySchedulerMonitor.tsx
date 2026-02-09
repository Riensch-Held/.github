import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Calendar, CheckCircle2, XCircle, Clock, TrendingUp, AlertCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { de } from "date-fns/locale";
import { toast } from "sonner";

interface SchedulerLog {
  id: string;
  created_at: string;
  response_status: number;
  response_body: any;
  duration_ms: number;
  error_message: string | null;
}

interface SchedulerStats {
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  lastRun: string | null;
  avgDuration: number;
  totalOrdersSynced: number;
  totalOrdersProcessed: number;
}

export function ShopifySchedulerMonitor() {
  const [logs, setLogs] = useState<SchedulerLog[]>([]);
  const [stats, setStats] = useState<SchedulerStats>({
    totalRuns: 0,
    successfulRuns: 0,
    failedRuns: 0,
    lastRun: null,
    avgDuration: 0,
    totalOrdersSynced: 0,
    totalOrdersProcessed: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetchSchedulerData = async () => {
    try {
      setLoading(true);

      // Fetch scheduler logs from bc_api_call_logs
      const { data: logsData, error: logsError } = await supabase
        .from("bc_api_call_logs")
        .select("*")
        .eq("endpoint_path", "shopify-order-sync-scheduler")
        .order("created_at", { ascending: false })
        .limit(50);

      if (logsError) throw logsError;

      setLogs(logsData || []);

      // Calculate statistics
      if (logsData && logsData.length > 0) {
        const successful = logsData.filter((log) => log.response_status === 200).length;
        const failed = logsData.length - successful;
        const avgDuration =
          logsData.reduce((sum, log) => sum + (log.duration_ms || 0), 0) / logsData.length;

        let totalOrdersSynced = 0;
        let totalOrdersProcessed = 0;

        logsData.forEach((log) => {
          if (log.response_body && typeof log.response_body === 'object') {
            const body = log.response_body as any;
            if (body.results) {
              totalOrdersSynced += body.results.syncShopifyOrders?.synced || 0;
              totalOrdersProcessed += body.results.processOrders?.successful || 0;
            }
          }
        });

        setStats({
          totalRuns: logsData.length,
          successfulRuns: successful,
          failedRuns: failed,
          lastRun: logsData[0].created_at,
          avgDuration: Math.round(avgDuration),
          totalOrdersSynced,
          totalOrdersProcessed,
        });
      }
    } catch (error: any) {
      console.error("Error fetching scheduler data:", error);
      toast.error("Fehler beim Laden der Scheduler-Daten");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedulerData();

    // Refresh every 30 seconds
    const interval = setInterval(fetchSchedulerData, 30000);
    return () => clearInterval(interval);
  }, []);

  const getStatusBadge = (status: number, responseBody: any) => {
    if (status === 200 && responseBody?.success !== false) {
      return (
        <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Erfolgreich
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="bg-red-500/10 text-red-700 border-red-200">
        <XCircle className="w-3 h-3 mr-1" />
        Fehlgeschlagen
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gesamte Ausführungen</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalRuns}</div>
            <p className="text-xs text-muted-foreground">
              {stats.successfulRuns} erfolgreich, {stats.failedRuns} fehlgeschlagen
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Erfolgsquote</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.totalRuns > 0
                ? Math.round((stats.successfulRuns / stats.totalRuns) * 100)
                : 0}
              %
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.successfulRuns} von {stats.totalRuns} Ausführungen
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ø Ausführungszeit</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgDuration}ms</div>
            <p className="text-xs text-muted-foreground">
              {stats.lastRun
                ? `Letzte Ausführung ${formatDistanceToNow(new Date(stats.lastRun), {
                    addSuffix: true,
                    locale: de,
                  })}`
                : "Noch keine Ausführung"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Bestellungen verarbeitet</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalOrdersProcessed}</div>
            <p className="text-xs text-muted-foreground">
              {stats.totalOrdersSynced} synchronisiert
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Scheduler-Ausführungsverlauf</CardTitle>
          <CardDescription>
            Die letzten 50 Ausführungen des automatischen Shopify-Order-Sync-Schedulers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Zeitpunkt</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Dauer</TableHead>
                  <TableHead>Synchronisiert</TableHead>
                  <TableHead>Verarbeitet</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const responseBody = log.response_body && typeof log.response_body === 'object' ? log.response_body as any : null;
                  const results = responseBody?.results;
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm">
                        {new Date(log.created_at).toLocaleString("de-DE")}
                      </TableCell>
                      <TableCell>{getStatusBadge(log.response_status, responseBody)}</TableCell>
                      <TableCell className="text-sm">{log.duration_ms || 0}ms</TableCell>
                      <TableCell className="text-sm">
                        {results?.syncShopifyOrders?.synced || 0} Bestellungen
                      </TableCell>
                      <TableCell className="text-sm">
                        <div className="flex flex-col gap-1">
                          <span className="text-green-600">
                            ✓ {results?.processOrders?.successful || 0}
                          </span>
                          {results?.processOrders?.failed > 0 && (
                            <span className="text-red-600">
                              ✗ {results.processOrders.failed}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs max-w-xs">
                        {log.error_message && (
                          <div className="text-red-600 truncate">{log.error_message}</div>
                        )}
                        {results?.errors && results.errors.length > 0 && (
                          <div className="text-amber-600 truncate">
                            {results.errors.join(", ")}
                          </div>
                        )}
                        {!log.error_message && (!results?.errors || results.errors.length === 0) && (
                          <span className="text-muted-foreground">Keine Fehler</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {logs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      Noch keine Scheduler-Ausführungen vorhanden
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
