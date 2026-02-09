import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Bot, 
  Database, 
  Zap, 
  Shield, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  ExternalLink,
  Sparkles,
  Server,
  FileText,
  Users,
  Package,
  Receipt
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface IntegrationFeature {
  title: string;
  description: string;
  available: boolean;
  premium?: boolean;
}

const connectorFeatures: IntegrationFeature[] = [
  { title: "CRUD Operations", description: "Create, Read, Update, Delete records", available: true },
  { title: "Power Automate Flows", description: "Low-code workflow automation", available: true },
  { title: "User Permission Respect", description: "Actions run as authenticated user", available: true },
  { title: "Pre-defined Actions", description: "Standard BC entity operations", available: true },
];

const mcpServerFeatures: IntegrationFeature[] = [
  { title: "Custom API Pages", description: "Access AL extension APIs", available: true, premium: true },
  { title: "AI Orchestration", description: "Multi-step automated workflows", available: true, premium: true },
  { title: "HTTP Operations", description: "GET, POST, PATCH, DELETE", available: true, premium: true },
  { title: "Full Customization", description: "Extensible API management", available: true, premium: true },
];

const lovableRagFeatures: IntegrationFeature[] = [
  { title: "Article-Unit RAG", description: "Product data with 83 combinations", available: true },
  { title: "Product Pricing RAG", description: "42 products with prices", available: true },
  { title: "BC AI Query", description: "Natural Language → OData", available: true },
  { title: "BC AI Orchestrator", description: "Execute BC actions via AI", available: true },
];

export function CopilotIntegrationExplainer() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-background">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Bot className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle className="text-xl">Microsoft Copilot Premium + Business Central</CardTitle>
              <CardDescription>Integration Architecture für Riensch&Held GmbH & Co. KG</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">
              <CheckCircle2 className="h-3 w-3 mr-1" />
              Company ID konfiguriert
            </Badge>
            <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30">
              Tenant: a550577f-6f04-4907-a7ae-6154d3821430
            </Badge>
            <Badge variant="outline" className="bg-purple-500/10 text-purple-600 border-purple-500/30">
              <Sparkles className="h-3 w-3 mr-1" />
              Copilot Premium Ready
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Architecture Diagram */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-500" />
            Integration Architektur
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Copilot Studio */}
            <div className="p-4 rounded-lg border bg-blue-500/5 border-blue-500/20">
              <div className="flex items-center gap-2 mb-3">
                <Bot className="h-5 w-5 text-blue-500" />
                <span className="font-semibold text-sm">Copilot Studio</span>
              </div>
              <ul className="text-xs space-y-1.5 text-muted-foreground">
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-green-500 mt-0.5 shrink-0" />
                  <span>Low-code Agent Builder</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-green-500 mt-0.5 shrink-0" />
                  <span>Natural Language Interface</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-green-500 mt-0.5 shrink-0" />
                  <span>Teams/Web Publishing</span>
                </li>
              </ul>
            </div>

            {/* Arrow */}
            <div className="hidden md:flex items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <ArrowRight className="h-8 w-8 text-muted-foreground/50" />
                <span className="text-xs text-muted-foreground">MCP Server / Connector</span>
              </div>
            </div>

            {/* Business Central */}
            <div className="p-4 rounded-lg border bg-green-500/5 border-green-500/20">
              <div className="flex items-center gap-2 mb-3">
                <Database className="h-5 w-5 text-green-500" />
                <span className="font-semibold text-sm">Business Central</span>
              </div>
              <ul className="text-xs space-y-1.5 text-muted-foreground">
                <li className="flex items-start gap-1.5">
                  <Package className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
                  <span>Artikel & Inventar</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Users className="h-3 w-3 text-blue-500 mt-0.5 shrink-0" />
                  <span>Kunden & Lieferanten</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Receipt className="h-3 w-3 text-green-500 mt-0.5 shrink-0" />
                  <span>Aufträge & Rechnungen</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Connection to Lovable */}
          <div className="mt-6 p-4 rounded-lg border-2 border-dashed border-primary/30 bg-primary/5">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="font-semibold text-sm">Lovable AI Gateway Integration</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-2 rounded bg-background/80 border text-center">
                <code className="text-xs text-primary">bc-ai-query</code>
                <p className="text-[10px] text-muted-foreground mt-1">NL → OData</p>
              </div>
              <div className="p-2 rounded bg-background/80 border text-center">
                <code className="text-xs text-primary">article-unit-rag</code>
                <p className="text-[10px] text-muted-foreground mt-1">Produktdaten</p>
              </div>
              <div className="p-2 rounded bg-background/80 border text-center">
                <code className="text-xs text-primary">bc-ai-orchestrator</code>
                <p className="text-[10px] text-muted-foreground mt-1">Aktionen</p>
              </div>
              <div className="p-2 rounded bg-background/80 border text-center">
                <code className="text-xs text-primary">bc-odata-proxy</code>
                <p className="text-[10px] text-muted-foreground mt-1">API Proxy</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Connection Options */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* BC Connector */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">BC Connector</CardTitle>
              <Badge variant="secondary" className="text-xs">Standard</Badge>
            </div>
            <CardDescription className="text-xs">Power Platform Integration</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {connectorFeatures.map((feature, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-medium">{feature.title}</span>
                    <p className="text-muted-foreground text-[10px]">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* MCP Server */}
        <Card className="border-amber-500/30">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">MCP Server</CardTitle>
              <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-xs">Premium</Badge>
            </div>
            <CardDescription className="text-xs">Model Context Protocol</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {mcpServerFeatures.map((feature, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-medium">{feature.title}</span>
                    <p className="text-muted-foreground text-[10px]">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Lovable RAG */}
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Lovable RAG</CardTitle>
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 text-xs">Aktiv</Badge>
            </div>
            <CardDescription className="text-xs">AI-Powered Data Access</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {lovableRagFeatures.map((feature, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <span className="font-medium">{feature.title}</span>
                    <p className="text-muted-foreground text-[10px]">{feature.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* API Access Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Server className="h-5 w-5 text-blue-500" />
            Copilot Premium API Zugang
          </CardTitle>
          <CardDescription>Was Copilot Premium bietet</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4 className="font-semibold text-sm flex items-center gap-2">
                <Shield className="h-4 w-4 text-green-500" />
                MCP Server Fähigkeiten
              </h4>
              <ul className="text-xs space-y-1.5 text-muted-foreground ml-6">
                <li>• Direkter API-Zugriff auf alle BC-Entitäten</li>
                <li>• Custom AL Extension APIs aufrufbar</li>
                <li>• Server-side Business Logic (Preise, Rabatte)</li>
                <li>• Multi-step AI Orchestration</li>
                <li>• Full HTTP Operations (GET/POST/PATCH/DELETE)</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h4 className="font-semibold text-sm flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-500" />
                Typische Anwendungsfälle
              </h4>
              <ul className="text-xs space-y-1.5 text-muted-foreground ml-6">
                <li>• "Zeige offene Aufträge für Kunde X"</li>
                <li>• "Erstelle Verkaufsauftrag für Artikel Y"</li>
                <li>• "Prüfe Lagerbestand für Produkt Z"</li>
                <li>• "Buche Zahlung für Rechnung #123"</li>
                <li>• "Analysiere Umsatz der letzten 30 Tage"</li>
              </ul>
            </div>
          </div>

          <Separator />

          <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-amber-500 mt-0.5" />
              <div>
                <h4 className="font-semibold text-sm">Copilot Premium Vorbereitung</h4>
                <p className="text-xs text-muted-foreground mt-1">
                  Sobald Sie Copilot Premium aktivieren, können Sie einen API-Key hier eintragen. 
                  Das System ist bereit für:
                </p>
                <ul className="text-xs text-muted-foreground mt-2 space-y-1">
                  <li>✓ Custom AI Agents in Copilot Studio</li>
                  <li>✓ MCP Server Verbindung zu BC</li>
                  <li>✓ Integration mit Microsoft 365 (Teams, Outlook)</li>
                  <li>✓ Power Automate Premium Flows</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <a 
                href="https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/ai/create-agent-in-copilot-studio" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-1"
              >
                <ExternalLink className="h-3 w-3" />
                Copilot Studio Docs
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a 
                href="https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/ai/configure-mcp-server" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-1"
              >
                <ExternalLink className="h-3 w-3" />
                MCP Server Config
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
