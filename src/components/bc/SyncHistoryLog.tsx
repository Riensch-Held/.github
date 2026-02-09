import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, CheckCircle2, XCircle, Clock, AlertCircle, Filter, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { de } from "date-fns/locale";

interface SyncLog {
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
  triggered_by: string | null;
}

export default function SyncHistoryLog() {
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityTypeFilter, setEntityTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [filteredLogs, setFilteredLogs] = useState<SyncLog[]>([]);

  useEffect(() => {
    loadLogs();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('sync-logs-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bc_sync_logs'
        },
        () => {
          loadLogs();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    applyFilters();
  }, [logs, entityTypeFilter, statusFilter]);

  const applyFilters = () => {
    let filtered = [...logs];

    if (entityTypeFilter !== "all") {
      filtered = filtered.filter(log => log.entity_type === entityTypeFilter);
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter(log => log.status === statusFilter);
    }

    setFilteredLogs(filtered);
  };

  const clearFilters = () => {
    setEntityTypeFilter("all");
    setStatusFilter("all");
  };

  const hasActiveFilters = entityTypeFilter !== "all" || statusFilter !== "all";

  const loadLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('bc_sync_logs')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      setLogs(data || []);
    } catch (error) {
      console.error('Error loading sync logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'running':
        return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">Erfolgreich</Badge>;
      case 'failed':
        return <Badge variant="destructive">Fehlgeschlagen</Badge>;
      case 'running':
        return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">Läuft</Badge>;
      default:
        return <Badge variant="outline">Ausstehend</Badge>;
    }
  };

  const getEntityTypeLabel = (entityType: string) => {
    const labels: Record<string, string> = {
      'products': 'Produkte',
      'inventory': 'Bestand',
      'product-units': 'Produkteinheiten',
      'desadv': 'DESADV',
      'orders': 'Aufträge',
      'expenses': 'Ausgaben'
    };
    return labels[entityType] || entityType;
  };

  const getSyncTypeLabel = (syncType: string) => {
    return syncType === 'full' ? 'Vollständig' : 'Inkrementell';
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Synchronisierungshistorie</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle>Synchronisierungshistorie</CardTitle>
            <CardDescription>
              Letzte 20 Synchronisierungen zwischen Business Central und Supabase
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={entityTypeFilter} onValueChange={setEntityTypeFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Entitätstyp" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Typen</SelectItem>
                <SelectItem value="products">Produkte</SelectItem>
                <SelectItem value="inventory">Bestand</SelectItem>
                <SelectItem value="product-units">Produkteinheiten</SelectItem>
                <SelectItem value="desadv">DESADV</SelectItem>
                <SelectItem value="orders">Aufträge</SelectItem>
                <SelectItem value="expenses">Ausgaben</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Status</SelectItem>
                <SelectItem value="completed">Erfolgreich</SelectItem>
                <SelectItem value="failed">Fehlgeschlagen</SelectItem>
                <SelectItem value="running">Läuft</SelectItem>
              </SelectContent>
            </Select>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-9"
              >
                <X className="w-4 h-4 mr-1" />
                Filter zurücksetzen
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>
              {logs.length === 0 
                ? "Noch keine Synchronisierungen durchgeführt"
                : "Keine Einträge gefunden. Versuchen Sie andere Filter."}
            </p>
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">Status</TableHead>
                  <TableHead>Entitätstyp</TableHead>
                  <TableHead>Typ</TableHead>
                  <TableHead className="text-right">Erfolgreich</TableHead>
                  <TableHead className="text-right">Fehlgeschlagen</TableHead>
                  <TableHead className="text-right">Dauer</TableHead>
                  <TableHead>Zeitpunkt</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>{getStatusIcon(log.status)}</TableCell>
                    <TableCell className="font-medium">
                      {getEntityTypeLabel(log.entity_type)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {getSyncTypeLabel(log.sync_type)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {log.records_synced || 0}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {log.records_failed > 0 ? (
                        <span className="text-red-500">{log.records_failed}</span>
                      ) : (
                        log.records_failed
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {log.duration_seconds ? `${log.duration_seconds}s` : '-'}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(log.started_at), {
                        addSuffix: true,
                        locale: de
                      })}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(log.status)}
                      {log.error_message && (
                        <div className="text-xs text-red-500 mt-1 max-w-[200px] truncate" title={log.error_message}>
                          {log.error_message}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
