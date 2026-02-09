import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle, Clock, TrendingUp } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface SyncLog {
  id: string;
  sync_type: string;
  entity_type: string;
  status: string;
  records_synced: number;
  records_failed: number;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
}

export function BCMonitoringDashboard() {
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    successful: 0,
    failed: 0,
    running: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSyncLogs();
    const interval = setInterval(loadSyncLogs, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const loadSyncLogs = async () => {
    try {
      const { data, error } = await supabase
        .from("bc_sync_logs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(20);

      if (error) throw error;

      if (data) {
        setLogs(data);
        
        // Calculate stats
        const now = new Date();
        const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const recentLogs = data.filter(log => new Date(log.started_at) > last24h);
        
        setStats({
          total: recentLogs.length,
          successful: recentLogs.filter(l => l.status === 'completed').length,
          failed: recentLogs.filter(l => l.status === 'failed').length,
          running: recentLogs.filter(l => l.status === 'running').length,
        });
      }
    } catch (error) {
      console.error("Error loading sync logs:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" /> Erfolgreich</Badge>;
      case 'failed':
        return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" /> Fehlgeschlagen</Badge>;
      case 'running':
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" /> Läuft</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('de-DE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return <div className="text-center py-8">Lade Monitoring-Daten...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">BC Sync Monitoring</h2>
        <p className="text-muted-foreground">
          Überwachung der Business Central Synchronisierung (Letzte 24 Stunden)
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gesamt</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">Sync-Vorgänge</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Erfolgreich</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">{stats.successful}</div>
            <p className="text-xs text-muted-foreground">
              {stats.total > 0 ? Math.round((stats.successful / stats.total) * 100) : 0}% Erfolgsrate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fehlgeschlagen</CardTitle>
            <AlertCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{stats.failed}</div>
            <p className="text-xs text-muted-foreground">
              {stats.failed > 0 ? 'Admin-Benachrichtigung gesendet' : 'Keine Fehler'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Läuft aktuell</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-500">{stats.running}</div>
            <p className="text-xs text-muted-foreground">Aktive Sync-Vorgänge</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Sync Logs */}
      <Card>
        <CardHeader>
          <CardTitle>Letzte Synchronisierungen</CardTitle>
          <CardDescription>
            Chronologische Übersicht aller BC Sync-Vorgänge
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Zeitpunkt</TableHead>
                <TableHead>Typ</TableHead>
                <TableHead>Entität</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Erfolgreich</TableHead>
                <TableHead>Fehlgeschlagen</TableHead>
                <TableHead>Dauer</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    Keine Sync-Logs gefunden
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-sm">
                      {formatDate(log.started_at)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{log.sync_type}</Badge>
                    </TableCell>
                    <TableCell>{log.entity_type}</TableCell>
                    <TableCell>{getStatusBadge(log.status)}</TableCell>
                    <TableCell className="text-green-600 font-medium">
                      {log.records_synced || 0}
                    </TableCell>
                    <TableCell className="text-red-600 font-medium">
                      {log.records_failed || 0}
                    </TableCell>
                    <TableCell>
                      {log.duration_seconds ? `${log.duration_seconds}s` : '-'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Failed Syncs Alert */}
      {stats.failed > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-red-700 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Fehlgeschlagene Synchronisierungen
            </CardTitle>
            <CardDescription>
              E-Mail-Benachrichtigungen wurden an alle Administratoren gesendet
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {logs.filter(log => log.status === 'failed').slice(0, 5).map((log) => (
                <div key={log.id} className="p-3 bg-white rounded border border-red-200">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-sm">
                        {log.entity_type} ({log.sync_type})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(log.started_at)}
                      </p>
                    </div>
                  </div>
                  {log.error_message && (
                    <p className="text-sm text-red-600 mt-2">
                      {log.error_message}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
