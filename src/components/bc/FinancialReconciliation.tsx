import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { DollarSign, TrendingUp, AlertCircle, Sparkles, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface PlatformReconciliation {
  id: string;
  platform_name: string;
  reconciliation_period_start: string;
  reconciliation_period_end: string;
  gross_sales: number;
  platform_fees: number;
  commissions: number;
  net_payout: number;
  payout_status: string;
  ai_analysis: any;
  anomalies_detected: any;
}

export const FinancialReconciliation = () => {
  const [reconciliations, setReconciliations] = useState<PlatformReconciliation[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedReconciliation, setSelectedReconciliation] = useState<PlatformReconciliation | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [query, setQuery] = useState("");
  const [queryResult, setQueryResult] = useState("");
  const [querying, setQuerying] = useState(false);
  const { toast } = useToast();

  const fetchReconciliations = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('platform_reconciliation')
        .select('*')
        .order('reconciliation_period_start', { ascending: false })
        .limit(50);

      if (error) throw error;
      setReconciliations(data || []);
    } catch (error) {
      console.error('Error fetching reconciliations:', error);
      toast({
        title: "Fehler",
        description: "Abstimmungen konnten nicht geladen werden",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const analyzeReconciliation = async (id: string) => {
    setAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-financial-data', {
        body: {
          analysisType: 'reconciliation_analysis',
          reconciliationId: id,
        },
      });

      if (error) throw error;

      toast({
        title: "Erfolgreich",
        description: "KI-Analyse abgeschlossen",
      });

      // Refresh the selected reconciliation
      const { data: updated } = await supabase
        .from('platform_reconciliation')
        .select('*')
        .eq('id', id)
        .single();

      if (updated) {
        setSelectedReconciliation(updated);
        await fetchReconciliations();
      }
    } catch (error) {
      console.error('Error analyzing:', error);
      toast({
        title: "Fehler",
        description: "Analyse fehlgeschlagen",
        variant: "destructive",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const runNaturalQuery = async () => {
    if (!query.trim()) return;

    setQuerying(true);
    setQueryResult("");
    try {
      const { data, error } = await supabase.functions.invoke('analyze-financial-data', {
        body: {
          analysisType: 'natural_query',
          query: query,
        },
      });

      if (error) throw error;
      setQueryResult(data.answer);
    } catch (error) {
      console.error('Error querying:', error);
      toast({
        title: "Fehler",
        description: "Abfrage fehlgeschlagen",
        variant: "destructive",
      });
    } finally {
      setQuerying(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, string> = {
      'pending': 'secondary',
      'paid': 'default',
      'reconciled': 'default',
    };

    return (
      <Badge variant={statusMap[status] as any || 'secondary'}>
        {status}
      </Badge>
    );
  };

  useEffect(() => {
    fetchReconciliations();
  }, []);

  return (
    <div className="space-y-6">
      {/* AI Query Interface */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            KI-gestützte Finanzanalyse
          </CardTitle>
          <CardDescription>
            Stellen Sie Fragen zu Ihren Verkaufs- und Finanzdaten
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Textarea
              placeholder="z.B. Wie viel Umsatz hatten wir im letzten Monat? Welche Plattform hatte die höchsten Gebühren?"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-h-[100px]"
            />
          </div>
          <Button onClick={runNaturalQuery} disabled={querying || !query.trim()}>
            <Sparkles className={`h-4 w-4 mr-2 ${querying ? 'animate-pulse' : ''}`} />
            {querying ? "Analysiere..." : "Abfragen"}
          </Button>
          {queryResult && (
            <Card>
              <CardContent className="pt-6">
                <div className="prose prose-sm max-w-none">
                  <pre className="whitespace-pre-wrap">{queryResult}</pre>
                </div>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>

      {/* Reconciliation Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Plattform-Abstimmungen
              </CardTitle>
              <CardDescription>
                Finanzielle Abstimmung für alle Verkaufsplattformen
              </CardDescription>
            </div>
            <Button
              onClick={fetchReconciliations}
              variant="outline"
              size="sm"
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Aktualisieren
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {reconciliations.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <DollarSign className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>Keine Abstimmungen gefunden</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plattform</TableHead>
                  <TableHead>Zeitraum</TableHead>
                  <TableHead>Bruttoumsatz</TableHead>
                  <TableHead>Gebühren</TableHead>
                  <TableHead>Nettoumsatz</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reconciliations.map((rec) => (
                  <TableRow key={rec.id}>
                    <TableCell className="font-medium">
                      {rec.platform_name}
                    </TableCell>
                    <TableCell>
                      {new Date(rec.reconciliation_period_start).toLocaleDateString('de-DE')} -
                      {new Date(rec.reconciliation_period_end).toLocaleDateString('de-DE')}
                    </TableCell>
                    <TableCell>€{rec.gross_sales?.toFixed(2) || '0.00'}</TableCell>
                    <TableCell className="text-destructive">
                      -€{(rec.platform_fees + rec.commissions)?.toFixed(2) || '0.00'}
                    </TableCell>
                    <TableCell className="font-medium">
                      €{rec.net_payout?.toFixed(2) || '0.00'}
                    </TableCell>
                    <TableCell>{getStatusBadge(rec.payout_status)}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedReconciliation(rec)}
                        >
                          <TrendingUp className="h-4 w-4 mr-1" />
                          Details
                        </Button>
                        {rec.anomalies_detected?.length > 0 && (
                          <Badge variant="destructive" className="ml-2">
                            <AlertCircle className="h-3 w-3 mr-1" />
                            {rec.anomalies_detected.length}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Analysis Dialog */}
      <Dialog open={!!selectedReconciliation} onOpenChange={() => setSelectedReconciliation(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Finanzanalyse - {selectedReconciliation?.platform_name}
            </DialogTitle>
            <DialogDescription>
              Detaillierte KI-gestützte Analyse der Plattform-Abstimmung
            </DialogDescription>
          </DialogHeader>

          {selectedReconciliation && (
            <div className="space-y-4">
              {!selectedReconciliation.ai_analysis && (
                <Button
                  onClick={() => analyzeReconciliation(selectedReconciliation.id)}
                  disabled={analyzing}
                >
                  <Sparkles className={`h-4 w-4 mr-2 ${analyzing ? 'animate-pulse' : ''}`} />
                  {analyzing ? "Analysiere..." : "KI-Analyse starten"}
                </Button>
              )}

              {selectedReconciliation.ai_analysis && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Gesamtbewertung</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p>{selectedReconciliation.ai_analysis.overall_assessment}</p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Gebührenanalyse</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p>{selectedReconciliation.ai_analysis.fee_analysis}</p>
                      <div className="mt-4 grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Effektive Provision</p>
                          <p className="text-2xl font-bold">
                            {selectedReconciliation.ai_analysis.effective_commission_rate}%
                          </p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Rückerstattungsrate</p>
                          <p className="text-2xl font-bold">
                            {selectedReconciliation.ai_analysis.refund_rate}%
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {selectedReconciliation.ai_analysis.anomalies?.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <AlertCircle className="h-5 w-5 text-destructive" />
                          Erkannte Anomalien
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc list-inside space-y-2">
                          {selectedReconciliation.ai_analysis.anomalies.map((anomaly: string, i: number) => (
                            <li key={i}>{anomaly}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}

                  {selectedReconciliation.ai_analysis.recommendations?.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Empfehlungen</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="list-disc list-inside space-y-2">
                          {selectedReconciliation.ai_analysis.recommendations.map((rec: string, i: number) => (
                            <li key={i}>{rec}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};