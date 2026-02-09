import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Brain, Send, Code, Table, Sparkles, Loader2 } from "lucide-react";
import { aiQuerySchema } from "@/lib/validationSchemas";

interface QueryResult {
  success: boolean;
  query: any;
  result: any;
  error?: string;
}

export const AIQueryInterface = ({ configs }: { configs: any[] }) => {
  const [selectedConfig, setSelectedConfig] = useState('');
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QueryResult | null>(null);

  const handleQuery = async () => {
    if (!selectedConfig || !queryText.trim()) {
      toast.error('Bitte wählen Sie eine Konfiguration und geben Sie eine Abfrage ein');
      return;
    }

    // Validate input
    try {
      aiQuerySchema.parse({
        query: queryText,
        configId: selectedConfig,
      });
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || 'Ungültige Eingabe';
      toast.error(errorMessage);
      return;
    }

    try {
      setLoading(true);
      setResult(null);

      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-ai-query`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query: queryText,
            configId: selectedConfig,
          }),
        }
      );

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Abfrage fehlgeschlagen');
      }

      setResult(data);
      toast.success('Abfrage erfolgreich ausgeführt');
    } catch (error: any) {
      console.error('Query error:', error);
      toast.error(error.message || 'Fehler bei der Abfrage');
      setResult({
        success: false,
        query: null,
        result: null,
        error: error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const exampleQueries = [
    'Zeige mir alle Kunden',
    'Finde alle Artikel mit Bestand > 100',
    'Zeige die Top 5 Verkaufsaufträge',
    'Liste alle Lieferanten aus Deutschland',
    'Zeige offene Rechnungen',
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            KI-Gestützte Datenabfrage
          </CardTitle>
          <CardDescription>
            Fragen Sie Ihre BC-Daten in natürlicher Sprache ab
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">OData-Konfiguration</label>
            <Select value={selectedConfig} onValueChange={setSelectedConfig}>
              <SelectTrigger>
                <SelectValue placeholder="Wählen Sie eine Konfiguration" />
              </SelectTrigger>
              <SelectContent>
                {configs.map((config) => (
                  <SelectItem key={config.id} value={config.id}>
                    {config.config_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Ihre Abfrage</label>
            <div className="flex gap-2">
              <Input
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="z.B. Zeige mir alle Kunden aus Berlin"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !loading) {
                    handleQuery();
                  }
                }}
              />
              <Button onClick={handleQuery} disabled={loading || !selectedConfig}>
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              Beispiel-Abfragen
            </label>
            <div className="flex flex-wrap gap-2">
              {exampleQueries.map((example, idx) => (
                <Button
                  key={idx}
                  variant="outline"
                  size="sm"
                  onClick={() => setQueryText(example)}
                >
                  {example}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {result && (
        <>
          {/* Generated Query */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Code className="w-4 h-4" />
                Generierte OData-Abfrage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-sm bg-muted p-4 rounded-lg overflow-auto">
                {JSON.stringify(result.query, null, 2)}
              </pre>
              {result.query?.explanation && (
                <Alert className="mt-4">
                  <AlertDescription>
                    {result.query.explanation}
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* Results */}
          {result.success ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Table className="w-4 h-4" />
                  Ergebnisse
                </CardTitle>
              </CardHeader>
              <CardContent>
                {result.result?.value && Array.isArray(result.result.value) ? (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      {result.result.value.length} Datensätze gefunden
                    </p>
                    <div className="border rounded-lg overflow-auto max-h-96">
                      <pre className="text-xs p-4">
                        {JSON.stringify(result.result.value, null, 2)}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <pre className="text-sm bg-muted p-4 rounded-lg overflow-auto">
                    {JSON.stringify(result.result, null, 2)}
                  </pre>
                )}
              </CardContent>
            </Card>
          ) : (
            <Alert variant="destructive">
              <AlertDescription>
                Fehler: {result.error || 'Unbekannter Fehler'}
              </AlertDescription>
            </Alert>
          )}
        </>
      )}
    </div>
  );
};
