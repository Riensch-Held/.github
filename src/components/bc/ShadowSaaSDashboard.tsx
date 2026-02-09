import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Cloud, 
  Server, 
  Database, 
  RefreshCw, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  ArrowRightLeft,
  FileCode,
  Loader2
} from "lucide-react";

interface Mandant {
  id: string;
  mandant_code: string;
  mandant_name: string;
  environment_type: string;
  is_primary: boolean;
  migration_status: string;
  sync_direction: string;
  last_sync_at: string | null;
  config: unknown;
  data_count?: number;
  last_sync?: {
    status: string;
    completed_at: string;
    records_processed: number;
  };
}

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  entity_type: string | null;
  records_processed: number;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
}

export function ShadowSaaSDashboard() {
  const [mandants, setMandants] = useState<Mandant[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [stats, setStats] = useState({
    mandants: 0,
    active_mappings: 0,
    total_records: 0,
    recent_failures: 0,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Load mandants
      const { data: mandantData, error: mandantError } = await supabase
        .from("shadow_mandants")
        .select("*")
        .order("is_primary", { ascending: false });

      if (mandantError) throw mandantError;
      setMandants(mandantData || []);

      // Load recent sync logs
      const { data: logData, error: logError } = await supabase
        .from("shadow_sync_logs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(20);

      if (logError) throw logError;
      setSyncLogs(logData || []);

      // Calculate stats
      const { count: mappingCount } = await supabase
        .from("shadow_sync_mappings")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true);

      const { count: dataCount } = await supabase
        .from("shadow_data")
        .select("*", { count: "exact", head: true });

      const failedCount = (logData || []).filter(
        l => l.status === "failed" && 
        new Date(l.started_at) > new Date(Date.now() - 24 * 60 * 60 * 1000)
      ).length;

      setStats({
        mandants: mandantData?.length || 0,
        active_mappings: mappingCount || 0,
        total_records: dataCount || 0,
        recent_failures: failedCount,
      });

    } catch (error) {
      console.error("Error loading shadow data:", error);
      toast.error("Fehler beim Laden der Shadow-Daten");
    } finally {
      setLoading(false);
    }
  };

  const triggerSync = async (mandantId: string) => {
    try {
      setSyncing(mandantId);
      const { data, error } = await supabase.functions.invoke("shadow-sync-manager", {
        body: { action: "sync_mandant", mandantId },
      });

      if (error) throw error;
      toast.success(`Synchronisation gestartet: ${data.mandant}`);
      await loadData();
    } catch (error) {
      console.error("Sync error:", error);
      toast.error("Synchronisation fehlgeschlagen");
    } finally {
      setSyncing(null);
    }
  };

  const getEnvironmentIcon = (type: string) => {
    switch (type) {
      case "on_premise": return <Server className="h-4 w-4" />;
      case "saas": return <Cloud className="h-4 w-4" />;
      case "shadow": return <Database className="h-4 w-4" />;
      default: return <Server className="h-4 w-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed": return <Badge className="bg-green-500/10 text-green-500">Abgeschlossen</Badge>;
      case "in_progress": return <Badge className="bg-blue-500/10 text-blue-500">In Bearbeitung</Badge>;
      case "planned": return <Badge className="bg-yellow-500/10 text-yellow-500">Geplant</Badge>;
      case "paused": return <Badge className="bg-orange-500/10 text-orange-500">Pausiert</Badge>;
      case "running": return <Badge className="bg-blue-500/10 text-blue-500">Läuft</Badge>;
      case "failed": return <Badge variant="destructive">Fehler</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getMigrationProgress = (mandant: Mandant) => {
    switch (mandant.migration_status) {
      case "completed": return 100;
      case "in_progress": return 60;
      case "planned": return 10;
      case "paused": return 40;
      default: return 0;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mandanten</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.mandants}</div>
            <p className="text-xs text-muted-foreground">Konfigurierte Umgebungen</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aktive Mappings</CardTitle>
            <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.active_mappings}</div>
            <p className="text-xs text-muted-foreground">Sync-Konfigurationen</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Shadow-Datensätze</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total_records.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Replizierte Records</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fehler (24h)</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${stats.recent_failures > 0 ? "text-destructive" : "text-green-500"}`}>
              {stats.recent_failures}
            </div>
            <p className="text-xs text-muted-foreground">Fehlgeschlagene Syncs</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="mandants" className="space-y-4">
        <TabsList>
          <TabsTrigger value="mandants">Mandanten</TabsTrigger>
          <TabsTrigger value="logs">Sync-Protokoll</TabsTrigger>
          <TabsTrigger value="architecture">Architektur</TabsTrigger>
        </TabsList>

        <TabsContent value="mandants" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {mandants.map((mandant) => (
              <Card key={mandant.id} className={mandant.is_primary ? "border-primary" : ""}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getEnvironmentIcon(mandant.environment_type)}
                      <CardTitle className="text-lg">{mandant.mandant_name}</CardTitle>
                    </div>
                    {mandant.is_primary && (
                      <Badge variant="outline">Primary</Badge>
                    )}
                  </div>
                  <CardDescription>
                    {mandant.mandant_code} • {mandant.environment_type.replace("_", " ").toUpperCase()}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Migration Status</span>
                    {getStatusBadge(mandant.migration_status)}
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Fortschritt</span>
                      <span>{getMigrationProgress(mandant)}%</span>
                    </div>
                    <Progress value={getMigrationProgress(mandant)} className="h-2" />
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Sync-Richtung</span>
                    <span className="font-mono">{mandant.sync_direction}</span>
                  </div>

                  {mandant.last_sync_at && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Letzter Sync</span>
                      <span>{new Date(mandant.last_sync_at).toLocaleString("de-DE")}</span>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => triggerSync(mandant.id)}
                      disabled={syncing === mandant.id}
                    >
                      {syncing === mandant.id ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4 mr-2" />
                      )}
                      Sync starten
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Synchronisations-Protokoll</CardTitle>
                <Button variant="outline" size="sm" onClick={loadData}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Aktualisieren
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Zeitpunkt</TableHead>
                    <TableHead>Typ</TableHead>
                    <TableHead>Entity</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Dauer</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {syncLogs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        Keine Sync-Protokolle vorhanden
                      </TableCell>
                    </TableRow>
                  ) : (
                    syncLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-mono text-sm">
                          {new Date(log.started_at).toLocaleString("de-DE")}
                        </TableCell>
                        <TableCell>{log.sync_type}</TableCell>
                        <TableCell>{log.entity_type || "-"}</TableCell>
                        <TableCell>{getStatusBadge(log.status)}</TableCell>
                        <TableCell>{log.records_processed}</TableCell>
                        <TableCell>
                          {log.duration_ms ? `${log.duration_ms}ms` : "-"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="architecture">
          <Card>
            <CardHeader>
              <CardTitle>Hybrid Shadow SaaS Architektur</CardTitle>
              <CardDescription>
                Datenfluss zwischen OnPremise und Cloud-Umgebungen
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="p-4 border rounded-lg space-y-2 bg-orange-500/5 border-orange-500/20">
                  <div className="flex items-center gap-2">
                    <Server className="h-5 w-5 text-orange-500" />
                    <h3 className="font-semibold">OnPremise (R&H)</h3>
                  </div>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Hydra Maschinensteuerung</li>
                    <li>• Cosmo Mobile Datenerfassung</li>
                    <li>• Fertigung & Produktion</li>
                    <li>• Hauptmandant R&H</li>
                  </ul>
                </div>

                <div className="p-4 border rounded-lg space-y-2 bg-blue-500/5 border-blue-500/20">
                  <div className="flex items-center gap-2">
                    <Cloud className="h-5 w-5 text-blue-500" />
                    <h3 className="font-semibold">BC SaaS</h3>
                  </div>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• 1-2-3 Filter GmbH (Pilot)</li>
                    <li>• FNAC (geplant)</li>
                    <li>• Intercompany-Prozesse</li>
                    <li>• Verkauf & Verwaltung</li>
                  </ul>
                </div>

                <div className="p-4 border rounded-lg space-y-2 bg-purple-500/5 border-purple-500/20">
                  <div className="flex items-center gap-2">
                    <Database className="h-5 w-5 text-purple-500" />
                    <h3 className="font-semibold">Shadow Analytics</h3>
                  </div>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• AI-gestützte Analyse</li>
                    <li>• Reporting & Dashboards</li>
                    <li>• Nur-Lese Replikat</li>
                    <li>• Lovable Cloud Integration</li>
                  </ul>
                </div>
              </div>

              <div className="mt-6 p-4 bg-muted/50 rounded-lg">
                <h4 className="font-semibold mb-2 flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4" />
                  Datenfluss-Regeln
                </h4>
                <div className="grid gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span>Artikel/Inventar: OnPrem → SaaS</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span>Verkaufsaufträge: SaaS → OnPrem</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span>Analytics-Daten: OnPrem → Shadow (nur lesen)</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
