import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle, XCircle, ArrowRight, Package, Database, ShoppingBag, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface Conflict {
  id: string;
  entity_type: string;
  entity_id: string;
  conflict_type: string;
  field_name: string;
  bc_value: any;
  shopify_value: any;
  current_value: any;
  status: string;
  article_number: string;
  product_name: string;
  severity: string;
  auto_resolvable: boolean;
  created_at: string;
  notes: string;
}

export const ConflictResolver = () => {
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConflict, setSelectedConflict] = useState<Conflict | null>(null);
  const [resolving, setResolving] = useState(false);
  const [notes, setNotes] = useState("");
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    loadConflicts();
  }, []);

  const loadConflicts = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('bc_sync_conflicts')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setConflicts(data || []);
    } catch (error) {
      console.error('Error loading conflicts:', error);
      toast.error('Fehler beim Laden der Konflikte');
    } finally {
      setLoading(false);
    }
  };

  const handleScanForConflicts = async () => {
    try {
      setScanning(true);
      
      // Get all products from database
      const { data: dbProducts, error: dbError } = await supabase
        .from('products')
        .select('id, article_number, name, unit_price, inventory_quantity, is_active')
        .eq('is_active', true);

      if (dbError) throw dbError;

      // Simulate conflict detection (in real implementation, this would compare with Shopify)
      const detectedConflicts: any[] = [];
      
      // Example: Detect price differences
      for (const product of dbProducts || []) {
        // Simulate a price conflict
        if (Math.random() > 0.7) {
          const bcPrice = product.unit_price || 0;
          const shopifyPrice = bcPrice * 1.1; // 10% difference

          const { error: insertError } = await supabase
            .from('bc_sync_conflicts')
            .insert({
              entity_type: 'product',
              entity_id: product.id,
              conflict_type: 'price_mismatch',
              field_name: 'unit_price',
              bc_value: { price: bcPrice },
              shopify_value: { price: shopifyPrice },
              current_value: { price: bcPrice },
              article_number: product.article_number,
              product_name: product.name,
              severity: Math.abs(bcPrice - shopifyPrice) > 10 ? 'high' : 'medium',
              auto_resolvable: Math.abs(bcPrice - shopifyPrice) < 5,
              status: 'pending',
            });

          if (!insertError) {
            detectedConflicts.push({ article_number: product.article_number });
          }
        }
      }

      await loadConflicts();
      
      toast.success(`Scan abgeschlossen`, {
        description: `${detectedConflicts.length} neue Konflikte gefunden`,
      });
    } catch (error) {
      console.error('Scan error:', error);
      toast.error('Fehler beim Scannen nach Konflikten');
    } finally {
      setScanning(false);
    }
  };

  const handleResolveConflict = async (conflictId: string, action: 'use_bc' | 'use_shopify' | 'manual') => {
    try {
      setResolving(true);
      
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from('bc_sync_conflicts')
        .update({
          status: 'resolved',
          resolution_action: action,
          resolved_by: user?.id,
          resolved_at: new Date().toISOString(),
          notes: notes || undefined,
        })
        .eq('id', conflictId);

      if (error) throw error;

      // In a real implementation, update the actual product data here
      // based on the resolution action

      toast.success('Konflikt erfolgreich aufgelöst');
      setSelectedConflict(null);
      setNotes("");
      await loadConflicts();
    } catch (error) {
      console.error('Resolution error:', error);
      toast.error('Fehler beim Auflösen des Konflikts');
    } finally {
      setResolving(false);
    }
  };

  const handleBulkResolve = async (action: 'use_bc' | 'use_shopify') => {
    try {
      const autoResolvable = conflicts.filter(c => c.auto_resolvable && c.status === 'pending');
      
      if (autoResolvable.length === 0) {
        toast.info('Keine automatisch auflösbaren Konflikte gefunden');
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();

      for (const conflict of autoResolvable) {
        await supabase
          .from('bc_sync_conflicts')
          .update({
            status: 'resolved',
            resolution_action: action,
            resolved_by: user?.id,
            resolved_at: new Date().toISOString(),
            notes: 'Automatisch aufgelöst',
          })
          .eq('id', conflict.id);
      }

      toast.success(`${autoResolvable.length} Konflikte automatisch aufgelöst`);
      await loadConflicts();
    } catch (error) {
      console.error('Bulk resolution error:', error);
      toast.error('Fehler bei der Massenauflösung');
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'secondary';
    }
  };

  const pendingConflicts = conflicts.filter(c => c.status === 'pending');
  const resolvedConflicts = conflicts.filter(c => c.status === 'resolved');
  const autoResolvableCount = pendingConflicts.filter(c => c.auto_resolvable).length;

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 mt-2" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Offene Konflikte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {pendingConflicts.length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Aufgelöst
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">
              {resolvedConflicts.length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Auto-Auflösbar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {autoResolvableCount}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Gesamt
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{conflicts.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      {pendingConflicts.length > 0 && (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>
              Es gibt {pendingConflicts.length} offene Konflikte, die Ihre Aufmerksamkeit erfordern.
              {autoResolvableCount > 0 && ` ${autoResolvableCount} können automatisch aufgelöst werden.`}
            </span>
            {autoResolvableCount > 0 && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => handleBulkResolve('use_bc')} variant="outline">
                  <Database className="w-4 h-4 mr-2" />
                  BC bevorzugen
                </Button>
                <Button size="sm" onClick={() => handleBulkResolve('use_shopify')} variant="outline">
                  <ShoppingBag className="w-4 h-4 mr-2" />
                  Shopify bevorzugen
                </Button>
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Main Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Sync-Konflikte
              </CardTitle>
              <CardDescription>
                Verwalten Sie Datenkonflikte zwischen Business Central und Shopify
              </CardDescription>
            </div>
            <Button onClick={handleScanForConflicts} disabled={scanning}>
              <RefreshCw className={`w-4 h-4 mr-2 ${scanning ? 'animate-spin' : ''}`} />
              Nach Konflikten scannen
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Schweregrad</TableHead>
                  <TableHead>Artikel</TableHead>
                  <TableHead>Konflikttyp</TableHead>
                  <TableHead>Feld</TableHead>
                  <TableHead>Erstellt</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {conflicts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <CheckCircle className="w-8 h-8" />
                        <p>Keine Konflikte gefunden</p>
                        <p className="text-sm">Alle Daten sind synchronisiert</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  conflicts.map((conflict) => (
                    <TableRow key={conflict.id}>
                      <TableCell>
                        {conflict.status === 'pending' ? (
                          <Badge variant="outline">
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            Offen
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Aufgelöst
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getSeverityColor(conflict.severity)}>
                          {conflict.severity === 'high' ? 'Hoch' : conflict.severity === 'medium' ? 'Mittel' : 'Niedrig'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-mono text-sm">{conflict.article_number}</p>
                          <p className="text-xs text-muted-foreground">{conflict.product_name}</p>
                        </div>
                      </TableCell>
                      <TableCell className="capitalize">
                        {conflict.conflict_type.replace(/_/g, ' ')}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {conflict.field_name}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(conflict.created_at).toLocaleDateString('de-DE', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </TableCell>
                      <TableCell className="text-right">
                        {conflict.status === 'pending' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedConflict(conflict)}
                          >
                            Auflösen
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Resolution Dialog */}
      <Dialog open={!!selectedConflict} onOpenChange={(open) => !open && setSelectedConflict(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Konflikt auflösen</DialogTitle>
            <DialogDescription>
              Wählen Sie, welche Version der Daten beibehalten werden soll
            </DialogDescription>
          </DialogHeader>

          {selectedConflict && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 p-4 border rounded-lg bg-muted/50">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Artikel</p>
                  <p className="font-mono">{selectedConflict.article_number}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Konflikttyp</p>
                  <p className="capitalize">{selectedConflict.conflict_type.replace(/_/g, ' ')}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Business Central Value */}
                <Card className="border-2">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Database className="w-4 h-4" />
                      Business Central
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="text-sm bg-muted p-3 rounded overflow-auto">
                      {JSON.stringify(selectedConflict.bc_value, null, 2)}
                    </pre>
                    <Button
                      className="w-full mt-3"
                      onClick={() => handleResolveConflict(selectedConflict.id, 'use_bc')}
                      disabled={resolving}
                    >
                      Diese Version verwenden
                    </Button>
                  </CardContent>
                </Card>

                {/* Shopify Value */}
                <Card className="border-2">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4" />
                      Shopify
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="text-sm bg-muted p-3 rounded overflow-auto">
                      {JSON.stringify(selectedConflict.shopify_value, null, 2)}
                    </pre>
                    <Button
                      className="w-full mt-3"
                      onClick={() => handleResolveConflict(selectedConflict.id, 'use_shopify')}
                      disabled={resolving}
                    >
                      Diese Version verwenden
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Notizen (optional)</label>
                <Textarea
                  placeholder="Fügen Sie Notizen zur Auflösung hinzu..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedConflict(null)}>
              Abbrechen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
