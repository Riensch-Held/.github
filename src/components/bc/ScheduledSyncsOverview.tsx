import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Database, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";

interface SyncedData {
  id: string;
  entity_type: string;
  entity_id: string;
  data: any;
  bc_last_modified: string | null;
  synced_at: string;
  sync_schedule_id: string;
}

interface SyncSchedule {
  id: string;
  last_sync_at: string | null;
  last_sync_status: string | null;
  last_sync_records: number;
  endpoint?: {
    endpoint_name: string;
    entity_set: string;
  };
}

export default function ScheduledSyncsOverview() {
  const [syncedData, setSyncedData] = useState<SyncedData[]>([]);
  const [schedules, setSchedules] = useState<SyncSchedule[]>([]);
  const [stats, setStats] = useState({
    totalRecords: 0,
    lastSync: null as string | null,
    successfulSyncs: 0,
    failedSyncs: 0,
  });

  useEffect(() => {
    loadData();
    loadSchedules();

    // Subscribe to real-time updates
    const channel = supabase
      .channel('synced-data-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bc_synced_data'
        },
        () => {
          loadData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadData = async () => {
    const { data, error, count } = await supabase
      .from('bc_synced_data')
      .select('*', { count: 'exact' })
      .order('synced_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      setSyncedData(data);
      
      // Calculate stats
      const lastSyncRecord = data[0];
      setStats({
        totalRecords: count || 0,
        lastSync: lastSyncRecord?.synced_at || null,
        successfulSyncs: data.length,
        failedSyncs: 0, // This would come from sync logs
      });
    }
  };

  const loadSchedules = async () => {
    const { data, error } = await supabase
      .from('bc_sync_schedules')
      .select(`
        *,
        endpoint:bc_api_endpoints(endpoint_name, entity_set)
      `)
      .order('last_sync_at', { ascending: false })
      .limit(5);

    if (!error && data) {
      setSchedules(data);
    }
  };

  const getStatusIcon = (status: string | null) => {
    switch (status) {
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'partial_success':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Synchronisierte Datensätze
            </CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalRecords}</div>
            <p className="text-xs text-muted-foreground">
              In lokaler Datenbank
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Letzter Sync
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.lastSync 
                ? new Date(stats.lastSync).toLocaleTimeString()
                : '-'
              }
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.lastSync 
                ? new Date(stats.lastSync).toLocaleDateString()
                : 'Noch kein Sync'
              }
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Erfolgreiche Syncs
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.successfulSyncs}</div>
            <p className="text-xs text-muted-foreground">
              Datensätze erfolgreich
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Fehlgeschlagene Syncs
            </CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.failedSyncs}</div>
            <p className="text-xs text-muted-foreground">
              Fehler aufgetreten
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Letzte Sync-Aktivitäten</CardTitle>
          <CardDescription>
            Übersicht der letzten Synchronisierungen
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead>Endpoint</TableHead>
                <TableHead>Datensätze</TableHead>
                <TableHead>Zeitpunkt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedules.map((schedule) => (
                <TableRow key={schedule.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(schedule.last_sync_status)}
                      <Badge variant={
                        schedule.last_sync_status === 'success' ? 'default' :
                        schedule.last_sync_status === 'failed' ? 'destructive' :
                        'secondary'
                      }>
                        {schedule.last_sync_status || 'pending'}
                      </Badge>
                    </div>
                  </TableCell>
                  <TableCell>{schedule.endpoint?.endpoint_name}</TableCell>
                  <TableCell>{schedule.last_sync_records}</TableCell>
                  <TableCell>
                    {schedule.last_sync_at 
                      ? new Date(schedule.last_sync_at).toLocaleString()
                      : '-'
                    }
                  </TableCell>
                </TableRow>
              ))}

              {schedules.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    Keine Sync-Aktivitäten vorhanden
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Zuletzt synchronisierte Daten</CardTitle>
          <CardDescription>
            Die neuesten 50 synchronisierten Datensätze
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entity Type</TableHead>
                <TableHead>Entity ID</TableHead>
                <TableHead>BC Änderung</TableHead>
                <TableHead>Synchronisiert</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {syncedData.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Badge variant="outline">{item.entity_type}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-sm">{item.entity_id}</TableCell>
                  <TableCell>
                    {item.bc_last_modified 
                      ? new Date(item.bc_last_modified).toLocaleString()
                      : '-'
                    }
                  </TableCell>
                  <TableCell>
                    {new Date(item.synced_at).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}

              {syncedData.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    Keine Daten synchronisiert
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

// Named export for compatibility
export { ScheduledSyncsOverview };
