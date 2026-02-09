import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { 
  Bot, 
  Database, 
  Zap, 
  Shield, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle,
  Code,
  Terminal,
  FileText,
  Package,
  CreditCard,
  Search,
  ArrowRight,
  Copy,
  Check,
  Sparkles,
  Server,
  Users,
  Receipt,
  Clock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

interface IntegrationFeature {
  title: string;
  description: string;
  available: boolean;
  premium?: boolean;
}

const connectorFeatures: IntegrationFeature[] = [
  { title: 'Standard BC Entities', description: 'Kunden, Artikel, Aufträge, Rechnungen', available: true },
  { title: 'Power Automate Flows', description: 'Low-Code CRUD Operationen', available: true },
  { title: 'Entra ID Auth', description: 'Microsoft Identity Platform', available: true },
  { title: 'API v2.0 Endpunkte', description: 'Standard REST APIs', available: true },
];

const mcpServerFeatures: IntegrationFeature[] = [
  { title: 'Custom API Pages', description: 'AL-basierte Erweiterungen', available: true, premium: true },
  { title: 'AI Orchestration', description: 'Multi-Step Workflows', available: true, premium: true },
  { title: 'HTTP Operations', description: 'GET/POST/PATCH/DELETE', available: true, premium: true },
  { title: 'Schema Validation', description: 'JSON Schema für Tools', available: true, premium: true },
];

const lovableRagFeatures: IntegrationFeature[] = [
  { title: 'Preislisten-Suche', description: 'SKU/GTIN Mapping', available: true },
  { title: 'Artikel-Einheiten RAG', description: '83 Kombinationen aktiv', available: true },
  { title: 'Dokumenten-Grounding', description: 'Policies, Handbücher', available: true },
  { title: 'API-Anreicherung', description: 'BC Bestände + RAG Preise', available: true },
];

const useCases = [
  {
    id: 'order-queries',
    title: 'Order Queries',
    icon: FileText,
    description: 'Aufträge abfragen nach Nummer, Datum, Status',
    endpoint: 'GET /salesOrders?$filter=number eq \'{No.}\'',
    example: 'Zeige mir Auftrag VK-2024-001234'
  },
  {
    id: 'inventory-checks',
    title: 'Inventory Checks',
    icon: Package,
    description: 'Bestandsabfragen mit GTIN, Einheiten, Standort',
    endpoint: 'GET /items(\'{itemId}\')',
    example: 'Wie viel 604207212 VKT M haben wir auf Lager?'
  },
  {
    id: 'payment-posting',
    title: 'Payment Posting',
    icon: CreditCard,
    description: 'Zahlungen buchen via Standard-Action oder Custom API',
    endpoint: 'POST /salesOrders({id})/shipAndInvoice',
    example: 'Buche Rechnung für Auftrag VK-2024-001234'
  },
  {
    id: 'price-availability',
    title: 'Preis + Verfügbarkeit',
    icon: Search,
    description: 'RAG Preisabfrage + BC Bestandsprüfung kombiniert',
    endpoint: 'RAG lookup + GET /items',
    example: '604207212 VKT M: 56,64 € - Bestand: 1.250 Stk'
  },
  {
    id: 'vat-id-export',
    title: 'USt-ID Export',
    icon: Receipt,
    description: 'Kunden-USt-ID für ERP-Auszahlungsdatei abrufen',
    endpoint: 'GET /customers?$filter=displayName eq \'{name}\'&$select=taxRegistrationNumber',
    example: 'Hole USt-ID für Kunde "ARBOL TORREFACTEUR" → FR12345678901'
  }
];

const documentationLinks = [
  {
    category: 'Copilot Studio',
    links: [
      { title: 'HTTP Requests & Authoring', url: 'https://learn.microsoft.com/en-us/microsoft-copilot-studio/authoring-http-node' },
      { title: 'Workshop Labs', url: 'https://github.com/microsoft/CopilotStudioSamples/blob/master/CopilotStudioWorkshop/README.md' },
    ]
  },
  {
    category: 'BC ↔ Copilot',
    links: [
      { title: 'Create agents for BC', url: 'https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/ai/create-agent-in-copilot-studio' },
    ]
  },
  {
    category: 'BC API v2.0',
    links: [
      { title: 'API Reference', url: 'https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/api-reference/v2.0/' },
      { title: 'Endpoint Structure', url: 'https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/webservices/api-endpoint-structure' },
      { title: 'Endpoints Overview', url: 'https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/api-reference/v2.0/endpoints-apis-for-dynamics' },
    ]
  },
  {
    category: 'Custom API Pages',
    links: [
      { title: 'Developing Custom APIs', url: 'https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/developer/devenv-develop-custom-api' },
      { title: 'Best Practices', url: 'https://alguidelines.dev/docs/bestpractices/api-page/' },
    ]
  },
  {
    category: 'MCP Server',
    links: [
      { title: 'Model Context Protocol', url: 'https://learn.microsoft.com/en-us/agent-framework/user-guide/model-context-protocol/' },
      { title: 'Microsoft MCP Servers', url: 'https://github.com/microsoft/mcp' },
    ]
  },
];

const alCodeExample = `page 50150 "API Sales Post"
{
    PageType = API;
    APIPublisher = 'contoso';
    APIGroup    = 'bc-ext';
    APIVersion  = 'v1.0';
    EntityName      = 'salesPost';
    EntitySetName   = 'salesPosts';
    SourceTable = "Sales Header";
    DelayedInsert = true;
    ODataKeyFields = SystemId;

    layout { 
        area(content) { 
            field(SystemId; Rec.SystemId) { } 
            field("No."; Rec."No.") { } 
        } 
    }

    actions
    {
        area(Processing)
        {
            action(PostShipAndInvoice)
            {
                Caption = 'ShipAndInvoice';
                ApplicationArea = All;
                trigger OnAction()
                var 
                    SalesPost: Codeunit "Sales-Post (Yes/No)";
                begin
                    SalesPost.Run(Rec);
                end;
            }
        }
    }
}`;

const httpExample = `GET https://api.businesscentral.dynamics.com/v2.0/production/api/v2.0/companies({companyId})/items?$filter=number eq '604207212'
Authorization: Bearer {access_token}
Accept: application/json`;

const CodeBlock = ({ code, language }: { code: string; language: string }) => {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  return (
    <div className="relative">
      <pre className="bg-muted p-4 rounded-lg text-xs overflow-x-auto font-mono">
        <code>{code}</code>
      </pre>
      <Button 
        variant="ghost" 
        size="sm" 
        className="absolute top-2 right-2 h-8 w-8 p-0"
        onClick={handleCopy}
      >
        {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
      </Button>
    </div>
  );
};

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

      {/* Tabs for detailed information */}
      <Tabs defaultValue="architecture" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="architecture">Architektur</TabsTrigger>
          <TabsTrigger value="shadow-ai">Shadow AI</TabsTrigger>
          <TabsTrigger value="connections">Verbindungen</TabsTrigger>
          <TabsTrigger value="usecases">Use Cases</TabsTrigger>
          <TabsTrigger value="code">Code</TabsTrigger>
          <TabsTrigger value="docs">Dokumentation</TabsTrigger>
        </TabsList>

        <TabsContent value="architecture" className="space-y-4 mt-4">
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

          {/* API Endpoint Structure */}
          <Card className="bg-muted/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Terminal className="h-4 w-4" />
                API Endpoint Struktur
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="font-mono text-xs bg-background p-3 rounded border">
                <p className="text-muted-foreground">// Basis URL</p>
                <p>https://api.businesscentral.dynamics.com/v2.0/<span className="text-blue-500">{'{tenant-or-env}'}</span>/api/v2.0/</p>
                <p className="text-muted-foreground mt-2">// Mit Company</p>
                <p>.../companies(<span className="text-green-500">{'{companyId}'}</span>)/items</p>
              </div>
              <p className="text-muted-foreground">
                Company ID abrufen: <code className="bg-background px-1 rounded">GET /api/v2.0/companies</code>
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Shadow AI Tab */}
        <TabsContent value="shadow-ai" className="space-y-4 mt-4">
          <Card className="border-amber-500/30 bg-gradient-to-br from-amber-500/5 to-background">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-amber-500" />
                Shadow AI Agent Architecture
              </CardTitle>
              <CardDescription>
                AI-Agenten nutzen Shadow-Daten als primäre Entscheidungsgrundlage
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Typ A */}
              <div className="p-4 rounded-lg border bg-blue-500/5 border-blue-500/20">
                <div className="flex items-center gap-2 mb-3">
                  <Badge className="bg-blue-500 text-white">Typ A</Badge>
                  <span className="font-semibold">AI-Driven Decision Processes</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 rounded bg-background border">
                    <CheckCircle2 className="h-3 w-3 text-green-500 inline mr-1" />
                    EUDR-Prüfung
                  </div>
                  <div className="p-2 rounded bg-background border">
                    <CheckCircle2 className="h-3 w-3 text-green-500 inline mr-1" />
                    Lieferzeitprognosen
                  </div>
                  <div className="p-2 rounded bg-background border">
                    <CheckCircle2 className="h-3 w-3 text-green-500 inline mr-1" />
                    Preisvorschläge
                  </div>
                  <div className="p-2 rounded bg-background border">
                    <CheckCircle2 className="h-3 w-3 text-green-500 inline mr-1" />
                    Bestandsberechnungen
                  </div>
                  <div className="p-2 rounded bg-background border">
                    <CheckCircle2 className="h-3 w-3 text-green-500 inline mr-1" />
                    Anomaliedetektion
                  </div>
                  <div className="p-2 rounded bg-background border">
                    <CheckCircle2 className="h-3 w-3 text-green-500 inline mr-1" />
                    Genehmigungsentscheidungen
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  👉 Nutzen Shadow-Daten als primäre Entscheidungsgrundlage
                </p>
              </div>

              {/* Typ B */}
              <div className="p-4 rounded-lg border bg-green-500/5 border-green-500/20">
                <div className="flex items-center gap-2 mb-3">
                  <Badge className="bg-green-500 text-white">Typ B</Badge>
                  <span className="font-semibold">Event-Driven Echtzeit-Trigger</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="font-medium mb-2">Trigger-Events:</p>
                    <ul className="space-y-1">
                      <li className="flex items-center gap-1"><Zap className="h-3 w-3 text-amber-500" /> Neues Dokument</li>
                      <li className="flex items-center gap-1"><Zap className="h-3 w-3 text-amber-500" /> Geänderter Auftrag</li>
                      <li className="flex items-center gap-1"><Zap className="h-3 w-3 text-amber-500" /> Geänderter Lagerstand</li>
                      <li className="flex items-center gap-1"><Zap className="h-3 w-3 text-amber-500" /> KPI-Schwelle erreicht</li>
                      <li className="flex items-center gap-1"><Zap className="h-3 w-3 text-amber-500" /> AI-Event aus Fabric</li>
                    </ul>
                  </div>
                  <div>
                    <p className="font-medium mb-2">Sofortige Reaktionen:</p>
                    <ul className="space-y-1">
                      <li className="flex items-center gap-1"><ArrowRight className="h-3 w-3 text-green-500" /> Codeunit-Ausführung</li>
                      <li className="flex items-center gap-1"><ArrowRight className="h-3 w-3 text-green-500" /> API-Call</li>
                      <li className="flex items-center gap-1"><ArrowRight className="h-3 w-3 text-green-500" /> Agent-Action</li>
                      <li className="flex items-center gap-1"><ArrowRight className="h-3 w-3 text-green-500" /> Workflow-Update</li>
                    </ul>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  👉 Perfekt für zeitkritische Reaktionen innerhalb des Shadow-Systems
                </p>
              </div>

              {/* Typ C */}
              <div className="p-4 rounded-lg border bg-purple-500/5 border-purple-500/20">
                <div className="flex items-center gap-2 mb-3">
                  <Badge className="bg-purple-500 text-white">Typ C</Badge>
                  <span className="font-semibold">Zeitkritische AI-Berechnungen</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 rounded bg-background border">Klassifizierung</div>
                  <div className="p-2 rounded bg-background border">Priorisierung</div>
                  <div className="p-2 rounded bg-background border">Risikoanalysen</div>
                  <div className="p-2 rounded bg-background border">Workload-Management</div>
                  <div className="p-2 rounded bg-background border">Matching (Supplier ↔ SKU)</div>
                  <div className="p-2 rounded bg-background border">Stochastische Prognosen</div>
                </div>
                <p className="text-xs text-green-600 mt-3 font-medium">
                  ➡️ Shadow = geringer Datendurchsatz + hohe Cloud-Performance → schnelle Ergebnisse
                </p>
              </div>

              {/* NICHT möglich */}
              <div className="p-4 rounded-lg border bg-destructive/5 border-destructive/20">
                <div className="flex items-center gap-2 mb-3">
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="font-semibold text-destructive">NICHT Echtzeit über Shadow</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 rounded bg-background border text-muted-foreground">Minutentakt-Produktion</div>
                  <div className="p-2 rounded bg-background border text-muted-foreground">MPDV-Maschinendaten</div>
                  <div className="p-2 rounded bg-background border text-muted-foreground">Große Bestandsbewegungen</div>
                  <div className="p-2 rounded bg-background border text-muted-foreground">Fertigungsaufträge</div>
                  <div className="p-2 rounded bg-background border text-muted-foreground">Warenausgang-Scanning</div>
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  ➡️ Shadow nutzt Snapshots, nicht Echtzeit. AI-Ergebnisse sind "eventual consistent".
                </p>
              </div>

              {/* AI Agent Execution Flow */}
              <Card className="bg-muted/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Server className="h-4 w-4" />
                    AI-Agent Execution Flow
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded border bg-background text-center">
                      <div className="font-semibold text-primary mb-1">Schritt 1</div>
                      <p className="text-muted-foreground">On-Prem → Shadow</p>
                      <p className="text-xs mt-1">Selektive Daten sync (Artikel, Bestände, Aufträge)</p>
                    </div>
                    <div className="p-3 rounded border bg-background text-center">
                      <div className="font-semibold text-primary mb-1">Schritt 2</div>
                      <p className="text-muted-foreground">Shadow = AI Layer</p>
                      <p className="text-xs mt-1">MCP + Copilot + Fabric Zugriff</p>
                    </div>
                    <div className="p-3 rounded border bg-background text-center">
                      <div className="font-semibold text-primary mb-1">Schritt 3</div>
                      <p className="text-muted-foreground">AI-Agent Aktion</p>
                      <p className="text-xs mt-1">Prüfung, Genehmigung, Vorschlag, Alert</p>
                    </div>
                    <div className="p-3 rounded border bg-background text-center">
                      <div className="font-semibold text-primary mb-1">Schritt 4</div>
                      <p className="text-muted-foreground">Ergebnis → On-Prem</p>
                      <p className="text-xs mt-1">Async Rückspielung via API/Queue</p>
                    </div>
                  </div>
                  <p className="text-xs text-green-600 mt-4 text-center font-medium">
                    ⚡ Bis zu 95% schneller als On-Prem-Roundtrip
                  </p>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="connections" className="space-y-4 mt-4">
          {/* Connection Options */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* BC Connector */}
            <Card className="border-blue-500/30 bg-blue-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Database className="h-4 w-4 text-blue-500" />
                  BC Connector
                  <Badge variant="secondary" className="ml-auto text-xs">Standard</Badge>
                </CardTitle>
                <CardDescription className="text-xs">Power Platform Integration</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {connectorFeatures.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-xs">{feature.title}</p>
                        <p className="text-xs text-muted-foreground">{feature.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* MCP Server */}
            <Card className="border-purple-500/30 bg-purple-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Zap className="h-4 w-4 text-purple-500" />
                  MCP Server
                  <Badge className="ml-auto text-xs bg-purple-500">Premium</Badge>
                </CardTitle>
                <CardDescription className="text-xs">Model Context Protocol</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mcpServerFeatures.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <Sparkles className="h-4 w-4 text-purple-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-xs">{feature.title}</p>
                        <p className="text-xs text-muted-foreground">{feature.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Lovable RAG */}
            <Card className="border-green-500/30 bg-green-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Shield className="h-4 w-4 text-green-500" />
                  Lovable RAG
                  <Badge variant="outline" className="ml-auto text-xs border-green-500 text-green-600">Active</Badge>
                </CardTitle>
                <CardDescription className="text-xs">AI-Powered Data Access</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {lovableRagFeatures.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-xs">{feature.title}</p>
                        <p className="text-xs text-muted-foreground">{feature.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="usecases" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {useCases.map((useCase) => (
              <Card key={useCase.id} className="bg-muted/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <useCase.icon className="h-4 w-4 text-primary" />
                    {useCase.title}
                  </CardTitle>
                  <CardDescription className="text-xs">{useCase.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="font-mono text-xs bg-background p-2 rounded border overflow-x-auto">
                    {useCase.endpoint}
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <Bot className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    <span className="text-muted-foreground italic">"{useCase.example}"</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Workflow Example */}
          <Card className="bg-gradient-to-r from-blue-500/5 to-green-500/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Beispiel-Workflow: Preis + Verfügbarkeit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">1</Badge>
                  <div>
                    <p className="font-medium">RAG Lookup</p>
                    <p className="text-xs text-muted-foreground">lookup(number='604207212', unit='VKT M') → 56,64 €</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">2</Badge>
                  <div>
                    <p className="font-medium">HTTP Request</p>
                    <p className="text-xs text-muted-foreground">GET /items?$filter=number eq '604207212' → inventory</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className="shrink-0">3</Badge>
                  <div>
                    <p className="font-medium">Response</p>
                    <p className="text-xs text-muted-foreground">"Preis 56,64 €, Bestand 1.250 Stk; Verfügbar"</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="code" className="space-y-4 mt-4">
          <Collapsible defaultOpen>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="w-full justify-between">
                <span className="flex items-center gap-2">
                  <Code className="h-4 w-4" />
                  AL Custom API Page Beispiel
                </span>
                <Badge variant="secondary">AL</Badge>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <CodeBlock code={alCodeExample} language="al" />
              <p className="text-xs text-muted-foreground mt-2">
                Endpunkt: <code className="bg-muted px-1 rounded">/api/contoso/bc-ext/v1.0/companies({'{'}companyId{'}'})/salesPosts</code>
              </p>
            </CollapsibleContent>
          </Collapsible>

          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="w-full justify-between">
                <span className="flex items-center gap-2">
                  <Terminal className="h-4 w-4" />
                  HTTP Request Beispiel
                </span>
                <Badge variant="secondary">HTTP</Badge>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <CodeBlock code={httpExample} language="http" />
            </CollapsibleContent>
          </Collapsible>

          <Card className="bg-amber-500/10 border-amber-500/30">
            <CardContent className="pt-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-medium">On-Premise Hinweis</p>
                  <p className="text-muted-foreground">Native Copilot-Features sind Cloud (SaaS)-first. On-Prem erfordert Gateway/Custom Connectors.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="docs" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {documentationLinks.map((category) => (
              <Card key={category.category} className="bg-muted/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">{category.category}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {category.links.map((link) => (
                      <li key={link.title}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline flex items-center gap-1"
                        >
                          {link.title}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Webhooks Info */}
          <Card className="bg-muted/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Zap className="h-4 w-4" />
                Webhooks & Events
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              <p className="text-muted-foreground mb-2">
                Automatische Benachrichtigungen bei Änderungen in BC:
              </p>
              <code className="text-xs bg-background px-2 py-1 rounded border block">
                POST /subscriptions auf salesOrders, items, etc.
              </code>
              <a
                href="https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/api-reference/v2.0/dynamics-subscriptions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary hover:underline flex items-center gap-1 mt-2"
              >
                Subscriptions API Dokumentation
                <ExternalLink className="h-3 w-3" />
              </a>
            </CardContent>
          </Card>

          {/* Copilot Premium Preparation */}
          <Card className="border-amber-500/30">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-500" />
                Copilot Premium Vorbereitung
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Sobald Sie Copilot Premium aktivieren, können Sie einen API-Key hier eintragen. Das System ist bereit für:
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>✓ Custom AI Agents in Copilot Studio</li>
                <li>✓ MCP Server Verbindung zu BC</li>
                <li>✓ Integration mit Microsoft 365 (Teams, Outlook)</li>
                <li>✓ Power Automate Premium Flows</li>
              </ul>
              <div className="flex flex-wrap gap-2 pt-2">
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
                    href="https://learn.microsoft.com/en-us/agent-framework/user-guide/model-context-protocol/" 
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
        </TabsContent>
      </Tabs>
    </div>
  );
}
