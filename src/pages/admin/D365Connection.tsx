import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link2, CheckCircle2, XCircle, RefreshCw, Activity, Settings, Clock, FileUp, Package, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import BCSyncMonitor from "@/components/bc/BCSyncMonitor";
import SyncScheduleManager from "@/components/bc/SyncScheduleManager";
import { WebhookManager } from "@/components/bc/WebhookManager";
import { ProductImporter } from "@/components/bc/ProductImporter";
import { ProductMappingDashboard } from "@/components/bc/ProductMappingDashboard";
import ScheduledSyncsOverview from "@/components/bc/ScheduledSyncsOverview";
import { ConflictResolver } from "@/components/bc/ConflictResolver";
import { bcConfigSchema } from "@/lib/validationSchemas";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function D365Connection() {
  const { toast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncLogs, setSyncLogs] = useState<any[]>([]);
  const normalizeEnvironment = (env?: string | null) => {
    if (!env) return "Production";
    const value = env.toLowerCase();
    if (value === "sandbox") return "Sandbox";
    return "Production";
  };
  const [config, setConfig] = useState({
    tenantId: "a550577f-6f04-4907-a7ae-6154d3821430", // Pre-filled from user
    clientId: "",
    environment: "Sandbox", // User has test environment
    companyId: "",
    companyName: "Riensch&Held GmbH & Co. KG",
    managementEmail: "e.justus@riensch.de",
    shopifyFolderPath: "Shopify Orders",
  });
  const [testResult, setTestResult] = useState<{
    success?: boolean;
    message?: string;
    error?: string;
    details?: Record<string, boolean>;
    company?: { name: string };
  } | null>(null);

  useEffect(() => {
    loadConfig();
    loadSyncLogs();
  }, []);

  const requireSession = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      throw new Error("Bitte melden Sie sich an, um diese Aktion auszuführen.");
    }
    return session;
  };

  const loadConfig = async () => {
    const { data, error } = await supabase
      .from('bc_connection_config')
      .select('*')
      .eq('is_active', true)
      .maybeSingle();

    if (data) {
      setConfig({
        tenantId: data.tenant_id,
        clientId: data.client_id,
        environment: normalizeEnvironment(data.environment),
        companyId: data.company_id,
        companyName: data.company_name || "Riensch&Held GmbH & Co. KG",
        managementEmail: data.management_email || "e.justus@riensch.de",
        shopifyFolderPath: data.shopify_folder_path || "Shopify Orders",
      });
      setIsConnected(data.last_test_success ?? false);
    }
  };

  const loadSyncLogs = async () => {
    const { data, error } = await supabase
      .from('bc_sync_logs')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(10);

    if (data) {
      setSyncLogs(data);
    }
  };

  const handleTestConnection = async () => {
    // Basic validation before sending
    if (!config.tenantId || !config.clientId || !config.companyId) {
      toast({
        title: "Validierungsfehler",
        description: "Bitte füllen Sie alle Pflichtfelder aus (Tenant ID, Client ID, Company ID)",
        variant: "destructive",
      });
      return;
    }

    setIsTesting(true);
    setTestResult(null);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const session = await requireSession();
      
      // Save config first
      const { error: configError } = await supabase
        .from('bc_connection_config')
        .upsert({
          tenant_id: config.tenantId,
          client_id: config.clientId,
          environment: config.environment,
          company_id: config.companyId,
          company_name: config.companyName,
          management_email: config.managementEmail,
          shopify_folder_path: config.shopifyFolderPath,
          is_active: true,
          created_by: user?.id,
        });

      if (configError) throw configError;

      // Test connection with dedicated endpoint
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-test-connection`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const result = await response.json();
      setTestResult(result);

      if (result.success) {
        setIsConnected(true);
        toast({
          title: "Verbindung erfolgreich",
          description: `Verbunden mit: ${result.company?.name || config.companyName}`,
        });
      } else {
        setIsConnected(false);
        toast({
          title: "Verbindungsfehler",
          description: result.error,
          variant: "destructive",
        });
      }
    } catch (error: any) {
      setIsConnected(false);
      setTestResult({ success: false, message: error.message });
      toast({
        title: "Verbindungsfehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveConfig = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('bc_connection_config')
        .upsert({
          tenant_id: config.tenantId,
          client_id: config.clientId,
          environment: config.environment,
          company_id: config.companyId,
          company_name: config.companyName,
          management_email: config.managementEmail,
          shopify_folder_path: config.shopifyFolderPath,
          is_active: true,
          created_by: user?.id,
        });

      if (error) throw error;

      toast({
        title: "Konfiguration gespeichert",
        description: "Die Dynamics 365 BC Einstellungen wurden erfolgreich gespeichert.",
      });
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleSync = async (entityType: string) => {
    setIsSyncing(true);
    try {
      const session = await requireSession();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-sync`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            entityType,
            syncType: 'incremental',
          }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Sync failed');
      }

      const result = await response.json();
      
      toast({
        title: "Synchronisation erfolgreich",
        description: `${result.recordsSynced} Datensätze wurden synchronisiert.`,
      });

      // Reload sync logs
      await loadSyncLogs();
    } catch (error: any) {
      toast({
        title: "Synchronisationsfehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Link2 className="h-8 w-8" />
            Dynamics 365 Business Central
          </h1>
          <p className="text-muted-foreground mt-2">
            Verbinden Sie Ihre Business Central Umgebung für automatische Datensynchronisation
          </p>
        </div>
          <Badge variant={isConnected ? "default" : "destructive"} className="h-8">
          {isConnected ? (
            <>
              <CheckCircle2 className="h-4 w-4 mr-1" />
              Verbunden
            </>
          ) : (
            <>
              <XCircle className="h-4 w-4 mr-1" />
              Nicht verbunden
            </>
          )}
        </Badge>
      </div>

      <Tabs defaultValue="monitoring" className="space-y-6">
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="monitoring">
            <Activity className="h-4 w-4 mr-2" />
            Monitoring
          </TabsTrigger>
          <TabsTrigger value="conflicts">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Konflikte
          </TabsTrigger>
          <TabsTrigger value="mapping">
            <Package className="h-4 w-4 mr-2" />
            Zuordnungen
          </TabsTrigger>
          <TabsTrigger value="webhooks">
            <Link2 className="h-4 w-4 mr-2" />
            Webhooks
          </TabsTrigger>
          <TabsTrigger value="import">
            <FileUp className="h-4 w-4 mr-2" />
            Import
          </TabsTrigger>
          <TabsTrigger value="scheduler">
            <Clock className="h-4 w-4 mr-2" />
            Zeitpläne
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="h-4 w-4 mr-2" />
            Einstellungen
          </TabsTrigger>
        </TabsList>

        <TabsContent value="monitoring" className="space-y-6">
          <BCSyncMonitor />
        </TabsContent>

        <TabsContent value="conflicts" className="space-y-6">
          <ConflictResolver />
        </TabsContent>

        <TabsContent value="mapping" className="space-y-6">
          <ProductMappingDashboard />
        </TabsContent>

        <TabsContent value="webhooks" className="space-y-6">
          <WebhookManager />
        </TabsContent>

        <TabsContent value="import" className="space-y-6">
          <ProductImporter />
        </TabsContent>

        <TabsContent value="scheduler" className="space-y-6">
          <ScheduledSyncsOverview />
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          {/* Configuration Warning */}
          {(!config.tenantId || !config.clientId || !config.companyId) && (
            <Card className="border-destructive/50 bg-destructive/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-destructive text-lg">
                  <AlertTriangle className="h-5 w-5" />
                  Konfiguration unvollständig
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Die BC-Verbindung funktioniert nicht, weil folgende Felder fehlen:
                </p>
                <ul className="text-sm space-y-1">
                  {!config.tenantId && <li className="text-destructive">• Tenant ID fehlt</li>}
                  {!config.clientId && <li className="text-destructive">• Client ID fehlt</li>}
                  {!config.companyId && <li className="text-destructive">• Company ID fehlt</li>}
                </ul>
                <p className="text-xs text-muted-foreground mt-3">
                  Ohne diese Daten können keine Orders zu Business Central synchronisiert werden.
                </p>
              </CardContent>
            </Card>
          )}
          
          {/* Quick Access to Business Central */}
          <Card className="border-[#0078d4]/30 bg-gradient-to-br from-[#0078d4]/5 to-transparent">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[#0078d4]">
                <Link2 className="w-5 h-5" />
                Schnellzugriff
              </CardTitle>
              <CardDescription>
                Direkter Zugang zu Microsoft Dynamics 365 Business Central
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                asChild
                className="w-full bg-[#0078d4] hover:bg-[#0078d4]/90"
                size="lg"
              >
                <a 
                  href="https://businesscentral.dynamics.com/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                >
                  <Link2 className="w-4 h-4 mr-2" />
                  In Business Central anmelden
                </a>
              </Button>
              {config.tenantId && config.environment && (
                <Button 
                  asChild
                  variant="outline"
                  className="w-full border-[#0078d4]/30 hover:bg-[#0078d4]/10"
                >
                  <a 
                    href={`https://businesscentral.dynamics.com/${config.tenantId}/${config.environment}`}
                    target="_blank" 
                    rel="noopener noreferrer"
                  >
                    Direkt zu Ihrer Umgebung
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Verbindungseinstellungen</CardTitle>
                <CardDescription>
                  Konfigurieren Sie die Verbindung zu Ihrer Business Central Umgebung
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Tenant ID - Pre-filled */}
                <div className="space-y-2">
                  <Label htmlFor="tenantId" className="flex items-center gap-2">
                    Tenant ID <span className="text-destructive">*</span>
                    {config.tenantId && testResult?.details?.tenant_id && (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    )}
                  </Label>
                  <Input
                    id="tenantId"
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={config.tenantId}
                    onChange={(e) => setConfig({ ...config, tenantId: e.target.value })}
                    className={config.tenantId ? "border-green-500/50" : ""}
                  />
                  <p className="text-xs text-muted-foreground">
                    Aus der BC-URL: businesscentral.dynamics.com/<span className="font-mono text-primary">{config.tenantId || 'tenant-id'}</span>/...
                  </p>
                </div>

                {/* Client ID */}
                <div className="space-y-2">
                  <Label htmlFor="clientId" className="flex items-center gap-2">
                    Client ID (Azure AD App) <span className="text-destructive">*</span>
                    {config.clientId && testResult?.details?.client_id && (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    )}
                  </Label>
                  <Input
                    id="clientId"
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={config.clientId}
                    onChange={(e) => setConfig({ ...config, clientId: e.target.value })}
                    className={config.clientId ? "border-green-500/50" : "border-amber-500/50"}
                  />
                  <p className="text-xs text-muted-foreground">
                    Von Azure AD → App-Registrierungen → Ihre App → Application (client) ID
                  </p>
                </div>

                {/* Client Secret Info */}
                <div className="space-y-2 p-3 rounded-lg bg-muted/50 border">
                  <Label className="flex items-center gap-2">
                    Client Secret
                    {testResult?.details?.client_secret ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    )}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Das Client Secret ist als <code className="bg-background px-1 rounded">BC_CLIENT_SECRET</code> in den Backend-Secrets gespeichert.
                  </p>
                  {!testResult?.details?.client_secret && testResult && (
                    <p className="text-xs text-amber-600">
                      ⚠️ Secret nicht konfiguriert. Bitte in Lovable Cloud → Backend → Secrets hinzufügen.
                    </p>
                  )}
                </div>

                {/* Environment */}
                <div className="space-y-2">
                  <Label htmlFor="environment">Umgebung</Label>
                  <Select
                    value={config.environment}
                    onValueChange={(value) => setConfig({ ...config, environment: value })}
                  >
                    <SelectTrigger id="environment">
                      <SelectValue placeholder="Umgebung wählen" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Production">Production</SelectItem>
                      <SelectItem value="Sandbox">Sandbox (Test)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Aktuell: <span className="font-medium">{config.environment}</span> - Sie können später auf Production wechseln
                  </p>
                </div>

                {/* Company ID */}
                <div className="space-y-2">
                  <Label htmlFor="companyId" className="flex items-center gap-2">
                    Company ID <span className="text-destructive">*</span>
                    {config.companyId && testResult?.details?.company_id && (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    )}
                  </Label>
                  <Input
                    id="companyId"
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={config.companyId}
                    onChange={(e) => setConfig({ ...config, companyId: e.target.value })}
                    className={config.companyId ? "border-green-500/50" : "border-amber-500/50"}
                  />
                  <p className="text-xs text-muted-foreground">
                    In BC: Suche nach "Companies" API → ID der gewünschten Firma
                  </p>
                </div>

                {/* Company Name - Display only */}
                <div className="space-y-2">
                  <Label htmlFor="companyName">Firmenname</Label>
                  <Input
                    id="companyName"
                    placeholder="Riensch&Held GmbH & Co. KG"
                    value={config.companyName}
                    onChange={(e) => setConfig({ ...config, companyName: e.target.value })}
                    className="bg-muted/30"
                  />
                </div>

                {/* Management Email */}
                <div className="space-y-2">
                  <Label htmlFor="managementEmail">Verwaltungs-E-Mail</Label>
                  <Input
                    id="managementEmail"
                    type="email"
                    placeholder="e.justus@riensch.de"
                    value={config.managementEmail}
                    onChange={(e) => setConfig({ ...config, managementEmail: e.target.value })}
                  />
                </div>

                {/* Test Result Display */}
                {testResult && (
                  <div className={`p-3 rounded-lg border ${testResult.success ? 'bg-green-500/10 border-green-500/30' : 'bg-destructive/10 border-destructive/30'}`}>
                    <p className={`text-sm font-medium ${testResult.success ? 'text-green-600' : 'text-destructive'}`}>
                      {testResult.success ? '✓ ' : '✗ '}{testResult.message || testResult.error}
                    </p>
                    {testResult.company && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Verbunden mit: {testResult.company.name}
                      </p>
                    )}
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="shopifyFolderPath">Shopify Zielordner in BC</Label>
                  <Input
                    id="shopifyFolderPath"
                    placeholder="Shopify Orders"
                    value={config.shopifyFolderPath}
                    onChange={(e) => setConfig({ ...config, shopifyFolderPath: e.target.value })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Ordnerpfad in Business Central für Shopify Bestellungen
                  </p>
                </div>
                <div className="flex gap-2 pt-4">
                  <Button onClick={handleTestConnection} disabled={isTesting} className="flex-1">
                    {isTesting ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Teste...
                      </>
                    ) : (
                      "Verbindung testen"
                    )}
                  </Button>
                  <Button onClick={handleSaveConfig} variant="secondary" className="flex-1">
                    Speichern
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Synchronisationseinstellungen</CardTitle>
                <CardDescription>
                  Verwalten Sie die automatische Datensynchronisation
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">Artikel & Produkte</p>
                      <p className="text-sm text-muted-foreground">EUDR Produkte synchronisieren</p>
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => handleSync('products')}
                      disabled={!isConnected || isSyncing}
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                      Jetzt synchronisieren
                    </Button>
                  </div>
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">Bestellungen</p>
                      <p className="text-sm text-muted-foreground">Aufträge automatisch importieren</p>
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => handleSync('orders')}
                      disabled={!isConnected || isSyncing}
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                      Jetzt synchronisieren
                    </Button>
                  </div>
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">Lagerbestände</p>
                      <p className="text-sm text-muted-foreground">Bestände in Echtzeit abgleichen</p>
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => handleSync('inventory')}
                      disabled={!isConnected || isSyncing}
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                      Jetzt synchronisieren
                    </Button>
                  </div>
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">Artikeleinheiten</p>
                      <p className="text-sm text-muted-foreground">Verpackungseinheiten synchronisieren</p>
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => handleSync('product-units')}
                      disabled={!isConnected || isSyncing}
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                      Jetzt synchronisieren
                    </Button>
                  </div>
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">Reisekosten</p>
                      <p className="text-sm text-muted-foreground">Spesen an BC übermitteln</p>
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => handleSync('expenses')}
                      disabled={!isConnected || isSyncing}
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                      Jetzt synchronisieren
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
