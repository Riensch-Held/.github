import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Database,
  ShoppingCart,
  Truck,
  Brain,
  Sparkles,
  ArrowRight,
  Copy,
  ExternalLink,
  LayoutDashboard,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

interface SystemStatus {
  bcConnection: { connected: boolean; companyName: string | null; tenantId: string | null };
  shopifyEurope: { connected: boolean; orderCount: number; lastSync: string | null };
  shopifyNA: { connected: boolean; orderCount: number; lastSync: string | null };
  sendCloud: { connected: boolean; shipmentCount: number };
  ragSystem: { pricingCount: number; articleUnitCount: number };
}

interface ProjectTask {
  id: string;
  title: string;
  status: "completed" | "in_progress" | "pending" | "blocked";
  category: string;
  prompt: string;
}

const defaultTasks: ProjectTask[] = [
  { id: "EC.BC.00001", title: "BC Tenant ID konfigurieren", status: "completed", category: "BC", prompt: "" },
  { id: "EC.BC.00002", title: "BC Company ID setzen (Riensch&Held)", status: "completed", category: "BC", prompt: "" },
  { id: "EC.BC.00003", title: "BC Client Secret konfigurieren", status: "completed", category: "BC", prompt: "" },
  { id: "SN.SHOP.00001", title: "Shopify Europe Access Token", status: "completed", category: "Shopify", prompt: "" },
  { id: "SN.SHOP.00002", title: "Shopify NA Access Token", status: "completed", category: "Shopify", prompt: "" },
  { id: "SN.SC.00001", title: "SendCloud API Credentials", status: "completed", category: "SendCloud", prompt: "" },
  { id: "SN.SCM.00001", title: "Article-Unit RAG System", status: "completed", category: "RAG", prompt: "" },
  { id: "SN.SCM.00002", title: "SendCloud Sync Enhanced", status: "completed", category: "SendCloud", prompt: "" },
  { id: "AU.FIN.00001", title: "Monatliche Rechnungsgenerierung", status: "in_progress", category: "Finance", prompt: "Generiere eine Test-Rechnung für 1-2-3 Filter GmbH" },
  { id: "BE.FIN.00001", title: "Subsidiary Invoice PDF Format", status: "in_progress", category: "Finance", prompt: "Zeige mir die Rechnungsvorschau für den letzten Monat" },
  { id: "SN.CP.00001", title: "Copilot Premium Integration", status: "pending", category: "AI", prompt: "Sobald Copilot Premium aktiv ist, API-Key hier eintragen" },
  { id: "SN.CP.00002", title: "Custom AI Agents für BC", status: "pending", category: "AI", prompt: "Erstelle einen Custom Agent für Rechnungsanalyse" },
];

const phaseProgress = [
  { name: "Phase 1: BC-Verbindung", progress: 100, color: "bg-green-500" },
  { name: "Phase 2: Monatliche Rechnungen", progress: 85, color: "bg-blue-500" },
  { name: "Phase 3: SendCloud Integration", progress: 100, color: "bg-green-500" },
  { name: "Phase 4: Copilot Premium", progress: 10, color: "bg-amber-500" },
];

export default function ProjectOverview() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>({
    bcConnection: { connected: false, companyName: null, tenantId: null },
    shopifyEurope: { connected: false, orderCount: 0, lastSync: null },
    shopifyNA: { connected: false, orderCount: 0, lastSync: null },
    sendCloud: { connected: false, shipmentCount: 0 },
    ragSystem: { pricingCount: 0, articleUnitCount: 0 },
  });
  const [tasks, setTasks] = useState<ProjectTask[]>(defaultTasks);

  useEffect(() => {
    loadSystemStatus();
  }, []);

  const loadSystemStatus = async () => {
    setLoading(true);
    try {
      // Load BC Connection
      const { data: bcConfig } = await supabase
        .from("bc_connection_config")
        .select("company_name, tenant_id, is_active")
        .eq("is_active", true)
        .maybeSingle();

      // Load Shopify Stores
      const { data: stores } = await supabase
        .from("shopify_stores")
        .select("store_name, country, is_active, last_sync_at");

      // Load Order counts by store
      const { data: orders } = await supabase
        .from("shopify_orders")
        .select("store_id, id");

      // Load SendCloud Shipments
      const { count: shipmentCount } = await supabase
        .from("sendcloud_shipments")
        .select("id", { count: "exact", head: true });

      // Load RAG System stats
      const { count: pricingCount } = await supabase
        .from("product_pricing_catalog")
        .select("id", { count: "exact", head: true });

      const { count: articleUnitCount } = await supabase
        .from("product_units")
        .select("id", { count: "exact", head: true });

      const europeStore = stores?.find(s => s.store_name?.toLowerCase().includes("europe"));
      const naStore = stores?.find(s => s.store_name?.toLowerCase().includes("america") || s.store_name?.toLowerCase().includes("na"));

      setSystemStatus({
        bcConnection: {
          connected: !!bcConfig?.is_active,
          companyName: bcConfig?.company_name || null,
          tenantId: bcConfig?.tenant_id || null,
        },
        shopifyEurope: {
          connected: europeStore?.is_active ?? false,
          orderCount: orders?.length || 0,
          lastSync: europeStore?.last_sync_at ?? null,
        },
        shopifyNA: {
          connected: naStore?.is_active ?? false,
          orderCount: 0,
          lastSync: naStore?.last_sync_at ?? null,
        },
        sendCloud: {
          connected: (shipmentCount || 0) > 0,
          shipmentCount: shipmentCount || 0,
        },
        ragSystem: {
          pricingCount: pricingCount || 0,
          articleUnitCount: articleUnitCount || 0,
        },
      });
    } catch (error) {
      console.error("Error loading system status:", error);
    } finally {
      setLoading(false);
    }
  };

  const copyPrompt = (prompt: string) => {
    navigator.clipboard.writeText(prompt);
    toast.success("Prompt kopiert!");
  };

  const totalProgress = Math.round(
    phaseProgress.reduce((acc, p) => acc + p.progress, 0) / phaseProgress.length
  );

  const StatusIcon = ({ connected }: { connected: boolean }) =>
    connected ? (
      <CheckCircle2 className="h-5 w-5 text-green-500" />
    ) : (
      <XCircle className="h-5 w-5 text-destructive" />
    );

  const TaskStatusBadge = ({ status }: { status: ProjectTask["status"] }) => {
    const variants: Record<ProjectTask["status"], { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
      completed: { label: "Erledigt", variant: "default" },
      in_progress: { label: "In Arbeit", variant: "secondary" },
      pending: { label: "Ausstehend", variant: "outline" },
      blocked: { label: "Blockiert", variant: "destructive" },
    };
    return <Badge variant={variants[status].variant}>{variants[status].label}</Badge>;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Projekt-Übersicht</h1>
              <p className="text-sm text-muted-foreground">Riensch & Held Integration Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadSystemStatus} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Aktualisieren
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/bc")}>
              BC Dashboard
              <ExternalLink className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* Progress Overview */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Projekt-Fortschritt: {totalProgress}%
            </CardTitle>
            <CardDescription>Übersicht aller Implementierungsphasen</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {phaseProgress.map((phase) => (
              <div key={phase.name} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>{phase.name}</span>
                  <span className="font-medium">{phase.progress}%</span>
                </div>
                <Progress value={phase.progress} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* System Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <Database className="h-5 w-5 text-blue-500" />
                <StatusIcon connected={systemStatus.bcConnection.connected} />
              </div>
              <h3 className="font-semibold">Business Central</h3>
              <p className="text-xs text-muted-foreground truncate">
                {systemStatus.bcConnection.companyName || "Nicht verbunden"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <ShoppingCart className="h-5 w-5 text-green-500" />
                <StatusIcon connected={systemStatus.shopifyEurope.connected} />
              </div>
              <h3 className="font-semibold">Shopify Europe</h3>
              <p className="text-xs text-muted-foreground">
                {systemStatus.shopifyEurope.orderCount} Orders
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <ShoppingCart className="h-5 w-5 text-purple-500" />
                <StatusIcon connected={systemStatus.shopifyNA.connected} />
              </div>
              <h3 className="font-semibold">Shopify NA</h3>
              <p className="text-xs text-muted-foreground">
                {systemStatus.shopifyNA.orderCount} Orders
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <Truck className="h-5 w-5 text-amber-500" />
                <StatusIcon connected={systemStatus.sendCloud.connected} />
              </div>
              <h3 className="font-semibold">SendCloud</h3>
              <p className="text-xs text-muted-foreground">
                {systemStatus.sendCloud.shipmentCount} Shipments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <Brain className="h-5 w-5 text-pink-500" />
                <StatusIcon connected={systemStatus.ragSystem.pricingCount > 0} />
              </div>
              <h3 className="font-semibold">RAG System</h3>
              <p className="text-xs text-muted-foreground">
                {systemStatus.ragSystem.pricingCount} Preise, {systemStatus.ragSystem.articleUnitCount} Einheiten
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs for different views */}
        <Tabs defaultValue="tasks" className="space-y-4">
          <TabsList>
            <TabsTrigger value="tasks">Offene Aufgaben</TabsTrigger>
            <TabsTrigger value="rag">RAG-System</TabsTrigger>
            <TabsTrigger value="copilot">Copilot Bridge</TabsTrigger>
          </TabsList>

          {/* Tasks Tab */}
          <TabsContent value="tasks">
            <Card>
              <CardHeader>
                <CardTitle>ToDo-Tracker mit Prompt-Vorschlägen</CardTitle>
                <CardDescription>Aufgaben und nächste Schritte für die Integration</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {tasks.map((task) => (
                      <div
                        key={task.id}
                        className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="font-mono text-xs">
                            {task.id}
                          </Badge>
                          <div>
                            <p className="font-medium">{task.title}</p>
                            <p className="text-xs text-muted-foreground">{task.category}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <TaskStatusBadge status={task.status} />
                          {task.prompt && task.status !== "completed" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyPrompt(task.prompt)}
                              title="Prompt kopieren"
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* RAG System Tab */}
          <TabsContent value="rag">
            <Card>
              <CardHeader>
                <CardTitle>RAG-System als KI-Agent</CardTitle>
                <CardDescription>Retrieval-Augmented Generation für intelligente Datenabfragen</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* RAG Flow Diagram */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-2 border-blue-500/20 bg-blue-500/5">
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-8 w-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold">1</div>
                          <h4 className="font-semibold">RETRIEVAL</h4>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">Datenabruf aus Datenbanken</p>
                        <div className="space-y-2 text-xs">
                          <div className="p-2 bg-background rounded border">
                            <code>article_unit_full_info</code>
                            <p className="text-muted-foreground mt-1">{systemStatus.ragSystem.articleUnitCount} Artikel/Einheit Kombinationen</p>
                          </div>
                          <div className="p-2 bg-background rounded border">
                            <code>product_pricing_catalog</code>
                            <p className="text-muted-foreground mt-1">{systemStatus.ragSystem.pricingCount} Produkte mit Preisen</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-2 border-amber-500/20 bg-amber-500/5">
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-8 w-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold">2</div>
                          <h4 className="font-semibold">AUGMENTATION</h4>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">Kontext anreichern</p>
                        <div className="space-y-2 text-xs">
                          <div className="p-2 bg-background rounded border">
                            <p>User Query + Retrieved Data</p>
                            <ArrowRight className="h-4 w-4 my-2 text-muted-foreground" />
                            <p>Enriched Context für AI</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-2 border-green-500/20 bg-green-500/5">
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="h-8 w-8 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">3</div>
                          <h4 className="font-semibold">GENERATION</h4>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">Antwort generieren</p>
                        <div className="space-y-2 text-xs">
                          <div className="p-2 bg-background rounded border">
                            <code>google/gemini-2.5-flash</code>
                            <p className="text-muted-foreground mt-1">Lovable AI Gateway</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Available RAG Endpoints */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg border bg-muted/30">
                      <h4 className="font-semibold mb-2">article-unit-rag</h4>
                      <p className="text-sm text-muted-foreground mb-2">Produktdaten mit Verpackungseinheiten</p>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="outline" className="text-xs">lookup-by-sku</Badge>
                        <Badge variant="outline" className="text-xs">lookup-by-gtin</Badge>
                        <Badge variant="outline" className="text-xs">ai-query</Badge>
                      </div>
                    </div>
                    <div className="p-4 rounded-lg border bg-muted/30">
                      <h4 className="font-semibold mb-2">product-pricing-rag</h4>
                      <p className="text-sm text-muted-foreground mb-2">Preisliste und Produktkatalog</p>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant="outline" className="text-xs">lookup</Badge>
                        <Badge variant="outline" className="text-xs">search</Badge>
                        <Badge variant="outline" className="text-xs">bulk-lookup</Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Copilot Bridge Tab */}
          <TabsContent value="copilot">
            <Card>
              <CardHeader>
                <CardTitle>Microsoft Copilot ↔ Lovable AI Bridge</CardTitle>
                <CardDescription>Integration zwischen BC Copilot und Lovable AI Gateway</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Architecture Diagram */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-2 border-blue-600/20">
                      <CardContent className="pt-4 text-center">
                        <div className="h-12 w-12 mx-auto mb-3 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                          <Sparkles className="h-6 w-6" />
                        </div>
                        <h4 className="font-semibold">Microsoft Copilot</h4>
                        <p className="text-xs text-muted-foreground mt-1">In Business Central</p>
                        <div className="mt-3 text-xs space-y-1">
                          <p>• Daten suchen</p>
                          <p>• Dokumente finden</p>
                          <p>• Aufgaben planen</p>
                        </div>
                      </CardContent>
                    </Card>

                    <div className="flex items-center justify-center">
                      <div className="text-center">
                        <ArrowRight className="h-8 w-8 mx-auto text-muted-foreground" />
                        <p className="text-xs text-muted-foreground mt-2">OData v4 API</p>
                      </div>
                    </div>

                    <Card className="border-2 border-primary/20">
                      <CardContent className="pt-4 text-center">
                        <div className="h-12 w-12 mx-auto mb-3 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                          <Brain className="h-6 w-6" />
                        </div>
                        <h4 className="font-semibold">Lovable AI Gateway</h4>
                        <p className="text-xs text-muted-foreground mt-1">RAG + Edge Functions</p>
                        <div className="mt-3 text-xs space-y-1">
                          <p>• bc-ai-query</p>
                          <p>• bc-ai-orchestrator</p>
                          <p>• article-unit-rag</p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Copilot Premium Preparation */}
                  <Card className="border-dashed border-2">
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-3 mb-4">
                        <AlertCircle className="h-5 w-5 text-amber-500" />
                        <h4 className="font-semibold">Copilot Premium Vorbereitung</h4>
                        <Badge variant="outline">Coming Soon</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-4">
                        Sobald Sie Microsoft Copilot Premium aktivieren, können Sie hier den API-Key eintragen für erweiterte Funktionen:
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                        <div className="p-3 rounded border bg-muted/30">
                          <p className="font-medium">Custom AI Agents</p>
                          <p className="text-xs text-muted-foreground">BC-spezifische Workflows</p>
                        </div>
                        <div className="p-3 rounded border bg-muted/30">
                          <p className="font-medium">Advanced Analysis</p>
                          <p className="text-xs text-muted-foreground">Erweiterte Datenanalyse</p>
                        </div>
                        <div className="p-3 rounded border bg-muted/30">
                          <p className="font-medium">Copilot Studio</p>
                          <p className="text-xs text-muted-foreground">Multi-Step Workflows</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Button variant="outline" onClick={() => navigate("/bc")}>
                    Zum BC Dashboard mit Copilot Integration
                    <ExternalLink className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
