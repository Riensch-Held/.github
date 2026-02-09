import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  Activity, 
  AlertCircle, 
  AlertTriangle, 
  CheckCircle2, 
  PlayCircle, 
  Loader2,
  Database,
  ShoppingBag,
  FileCode,
  Key
} from "lucide-react";

interface DiagnosticResult {
  check_type: string;
  component: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  details?: any;
}

interface DiagnosticSummary {
  total_checks: number;
  errors: number;
  warnings: number;
  ok: number;
}

export const IntegrationDiagnostics = () => {
  const [loading, setLoading] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult[]>([]);
  const [summary, setSummary] = useState<DiagnosticSummary | null>(null);
  const [missingConfigPrompt, setMissingConfigPrompt] = useState<string>('');

  const runDiagnostics = async () => {
    try {
      setLoading(true);
      setDiagnostics([]);
      setSummary(null);
      setMissingConfigPrompt('');

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Nicht angemeldet');

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/integration-diagnostics`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          }
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Diagnostics fehlgeschlagen');
      }

      const data = await response.json();
      setDiagnostics(data.diagnostics);
      setSummary(data.summary);
      setMissingConfigPrompt(data.missing_config_prompt);

      toast.success('Diagnose abgeschlossen');
    } catch (error: any) {
      console.error('Diagnostic error:', error);
      toast.error(error.message || 'Fehler bei Diagnose');
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ok':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Activity className="w-5 h-5" />;
    }
  };

  const getComponentIcon = (component: string) => {
    if (component.includes('shopify')) return <ShoppingBag className="w-4 h-4" />;
    if (component.includes('business_central') || component.includes('bc_')) return <Database className="w-4 h-4" />;
    if (component.includes('lovable')) return <FileCode className="w-4 h-4" />;
    return <Key className="w-4 h-4" />;
  };

  const getCategoryLabel = (checkType: string) => {
    const labels: Record<string, string> = {
      'configuration': 'Konfiguration',
      'secrets': 'Secrets',
      'data_sync': 'Datensynchronisation',
      'data_quality': 'Datenqualität'
    };
    return labels[checkType] || checkType;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Integrations-Diagnose
          </CardTitle>
          <CardDescription>
            Prüfen Sie die Gesundheit Ihrer Shopify-BC Integration und identifizieren Sie fehlende Konfigurationen
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={runDiagnostics} 
            disabled={loading}
            className="w-full sm:w-auto"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                Diagnose läuft...
              </>
            ) : (
              <>
                <PlayCircle className="mr-2 w-4 h-4" />
                Diagnose starten
              </>
            )}
          </Button>

          {summary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold">{summary.total_checks}</div>
                <div className="text-sm text-muted-foreground">Checks</div>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold text-green-600">{summary.ok}</div>
                <div className="text-sm text-muted-foreground">OK</div>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold text-yellow-600">{summary.warnings}</div>
                <div className="text-sm text-muted-foreground">Warnungen</div>
              </div>
              <div className="p-4 border rounded-lg">
                <div className="text-2xl font-bold text-red-600">{summary.errors}</div>
                <div className="text-sm text-muted-foreground">Fehler</div>
              </div>
            </div>
          )}

          {missingConfigPrompt && (
            <Alert variant={summary && summary.errors > 0 ? "destructive" : "default"}>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Konfiguration</AlertTitle>
              <AlertDescription>
                <pre className="whitespace-pre-wrap text-xs mt-2 font-mono">
                  {missingConfigPrompt}
                </pre>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {diagnostics.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Diagnose-Ergebnisse</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {diagnostics.map((diagnostic, idx) => (
                <div 
                  key={idx}
                  className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-shrink-0 mt-0.5">
                    {getStatusIcon(diagnostic.status)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {getComponentIcon(diagnostic.component)}
                      <span className="font-medium text-sm">{diagnostic.component}</span>
                      <Badge variant="outline" className="text-xs">
                        {getCategoryLabel(diagnostic.check_type)}
                      </Badge>
                    </div>
                    <p className="text-sm">{diagnostic.message}</p>
                    {diagnostic.details && (
                      <details className="mt-2">
                        <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                          Details anzeigen
                        </summary>
                        <pre className="text-xs bg-muted p-2 rounded mt-1 overflow-auto">
                          {JSON.stringify(diagnostic.details, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
