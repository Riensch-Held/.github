import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Play, Pause } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface SyncSchedule {
  id: string;
  config_id: string;
  endpoint_id: string;
  sync_enabled: boolean;
  sync_interval_minutes: number;
  last_sync_at: string | null;
  last_sync_status: string | null;
  last_sync_records: number;
  next_sync_at: string | null;
  auto_sync: boolean;
  sync_filter: string | null;
  endpoint?: {
    endpoint_name: string;
    entity_set: string;
  };
  config?: {
    config_name: string;
  };
}

interface Endpoint {
  id: string;
  endpoint_name: string;
  entity_set: string;
  config_id: string;
}

export default function SyncScheduleManager() {
  const [schedules, setSchedules] = useState<SyncSchedule[]>([]);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [selectedEndpoint, setSelectedEndpoint] = useState("");
  const [syncInterval, setSyncInterval] = useState(60);
  const [autoSync, setAutoSync] = useState(false);
  const [syncFilter, setSyncFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadSchedules();
    loadEndpoints();
  }, []);

  const loadSchedules = async () => {
    const { data, error } = await supabase
      .from('bc_sync_schedules')
      .select(`
        *,
        endpoint:bc_api_endpoints(endpoint_name, entity_set),
        config:bc_odata_config(config_name)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: "Fehler beim Laden",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setSchedules(data || []);
  };

  const loadEndpoints = async () => {
    const { data, error } = await supabase
      .from('bc_api_endpoints')
      .select('*')
      .eq('is_active', true);

    if (error) {
      toast({
        title: "Fehler beim Laden",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setEndpoints(data || []);
  };

  const createSchedule = async () => {
    if (!selectedEndpoint) {
      toast({
        title: "Fehler",
        description: "Bitte wählen Sie einen Endpoint aus",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    const endpoint = endpoints.find(e => e.id === selectedEndpoint);
    const nextSyncAt = new Date();
    nextSyncAt.setMinutes(nextSyncAt.getMinutes() + syncInterval);

    const { error } = await supabase
      .from('bc_sync_schedules')
      .insert({
        endpoint_id: selectedEndpoint,
        config_id: endpoint?.config_id,
        sync_interval_minutes: syncInterval,
        auto_sync: autoSync,
        sync_filter: syncFilter || null,
        next_sync_at: autoSync ? nextSyncAt.toISOString() : null,
        sync_enabled: true,
      });

    setLoading(false);

    if (error) {
      toast({
        title: "Fehler beim Erstellen",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Sync Schedule erstellt",
      description: "Der Sync-Zeitplan wurde erfolgreich erstellt",
    });

    setSelectedEndpoint("");
    setSyncInterval(60);
    setAutoSync(false);
    setSyncFilter("");
    loadSchedules();
  };

  const deleteSchedule = async (id: string) => {
    const { error } = await supabase
      .from('bc_sync_schedules')
      .delete()
      .eq('id', id);

    if (error) {
      toast({
        title: "Fehler beim Löschen",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Sync Schedule gelöscht",
      description: "Der Sync-Zeitplan wurde erfolgreich gelöscht",
    });

    loadSchedules();
  };

  const toggleSchedule = async (id: string, enabled: boolean) => {
    const { error } = await supabase
      .from('bc_sync_schedules')
      .update({ sync_enabled: enabled })
      .eq('id', id);

    if (error) {
      toast({
        title: "Fehler beim Aktualisieren",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    loadSchedules();
  };

  const triggerSync = async (scheduleId: string) => {
    setLoading(true);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast({
        title: "Fehler",
        description: "Nicht authentifiziert",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    const { data, error } = await supabase.functions.invoke('bc-sync-data', {
      body: { scheduleId, manualTrigger: true },
    });

    setLoading(false);

    if (error) {
      toast({
        title: "Sync fehlgeschlagen",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Sync erfolgreich",
      description: `${data.recordsSynced} Datensätze synchronisiert`,
    });

    loadSchedules();
  };

  const getStatusBadge = (status: string | null) => {
    if (!status) return null;
    
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      success: "default",
      partial_success: "secondary",
      failed: "destructive",
    };

    return <Badge variant={variants[status] || "secondary"}>{status}</Badge>;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Neuen Sync-Zeitplan erstellen</CardTitle>
          <CardDescription>
            Konfigurieren Sie automatische Datensynchronisierung von BC zu Supabase
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Endpoint</Label>
            <Select value={selectedEndpoint} onValueChange={setSelectedEndpoint}>
              <SelectTrigger>
                <SelectValue placeholder="Endpoint auswählen" />
              </SelectTrigger>
              <SelectContent>
                {endpoints.map((endpoint) => (
                  <SelectItem key={endpoint.id} value={endpoint.id}>
                    {endpoint.endpoint_name} ({endpoint.entity_set})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Sync-Intervall (Minuten)</Label>
            <Input
              type="number"
              value={syncInterval}
              onChange={(e) => setSyncInterval(Number(e.target.value))}
              min={1}
            />
          </div>

          <div className="space-y-2">
            <Label>OData Filter (optional)</Label>
            <Input
              placeholder="z.B. Name eq 'Test'"
              value={syncFilter}
              onChange={(e) => setSyncFilter(e.target.value)}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="auto-sync"
              checked={autoSync}
              onCheckedChange={setAutoSync}
            />
            <Label htmlFor="auto-sync">Automatischer Sync aktivieren</Label>
          </div>

          <Button onClick={createSchedule} disabled={loading}>
            <Plus className="h-4 w-4 mr-2" />
            Zeitplan erstellen
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sync-Zeitpläne</CardTitle>
          <CardDescription>
            Verwalten Sie Ihre automatischen Synchronisierungen
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {schedules.map((schedule) => (
              <div
                key={schedule.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="space-y-1">
                  <div className="font-medium">
                    {schedule.endpoint?.endpoint_name}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {schedule.config?.config_name} • Alle {schedule.sync_interval_minutes} Minuten
                  </div>
                  {schedule.last_sync_at && (
                    <div className="text-sm text-muted-foreground">
                      Letzter Sync: {new Date(schedule.last_sync_at).toLocaleString()} 
                      {schedule.last_sync_status && (
                        <span className="ml-2">{getStatusBadge(schedule.last_sync_status)}</span>
                      )}
                      <span className="ml-2">({schedule.last_sync_records} Datensätze)</span>
                    </div>
                  )}
                  {schedule.next_sync_at && schedule.auto_sync && (
                    <div className="text-sm text-muted-foreground">
                      Nächster Sync: {new Date(schedule.next_sync_at).toLocaleString()}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => triggerSync(schedule.id)}
                    disabled={loading}
                  >
                    <Play className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleSchedule(schedule.id, !schedule.sync_enabled)}
                  >
                    {schedule.sync_enabled ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteSchedule(schedule.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}

            {schedules.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                Keine Sync-Zeitpläne vorhanden
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
