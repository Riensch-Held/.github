import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Search, Package, Barcode, RefreshCw, ExternalLink, CheckCircle, XCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface ProductMapping {
  id: string;
  article_number: string;
  bc_item_id: string;
  name: string;
  category: string;
  unit_count: number;
  total_units: number;
  is_active: boolean;
  synced_at: string;
  units: Array<{
    unit_code: string;
    quantity_per_unit: number;
    gtin: string;
    weight_g: number;
    packaging_description: string;
    is_active: boolean;
  }>;
}

export const ProductMappingDashboard = () => {
  const [mappings, setMappings] = useState<ProductMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadMappings();
  }, []);

  const loadMappings = async () => {
    try {
      setLoading(true);
      
      // Get all products with their units
      const { data: products, error: productsError } = await supabase
        .from('products')
        .select('id, article_number, bc_item_id, name, category, is_active, synced_at')
        .order('article_number');

      if (productsError) throw productsError;

      // Get all product units
      const { data: units, error: unitsError } = await supabase
        .from('product_units')
        .select('*')
        .order('article_number, unit_code');

      if (unitsError) throw unitsError;

      // Combine products with their units
      const mappingsData: ProductMapping[] = products?.map(product => {
        const productUnits = units?.filter(u => u.product_id === product.id) || [];
        const activeUnits = productUnits.filter(u => u.is_active);
        
        return {
          ...product,
          unit_count: activeUnits.length,
          total_units: productUnits.length,
          units: productUnits.map(u => ({
            unit_code: u.unit_code,
            quantity_per_unit: u.quantity_per_unit,
            gtin: u.gtin || '',
            weight_g: u.weight_g,
            packaging_description: u.packaging_description || u.unit_code,
            is_active: u.is_active,
          })),
        };
      }) || [];

      setMappings(mappingsData);
    } catch (error) {
      console.error('Error loading mappings:', error);
      toast.error('Fehler beim Laden der Produktzuordnungen');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMappings();
    setRefreshing(false);
    toast.success('Produktzuordnungen aktualisiert');
  };

  const handleSyncProduct = async (articleNumber: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-sync`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            entityType: 'products',
            syncType: 'incremental',
            filters: { article_number: articleNumber },
          }),
        }
      );

      if (!response.ok) throw new Error('Sync failed');

      toast.success(`Produkt ${articleNumber} erfolgreich synchronisiert`);
      await loadMappings();
    } catch (error) {
      console.error('Sync error:', error);
      toast.error('Synchronisation fehlgeschlagen');
    }
  };

  const filteredMappings = mappings.filter(mapping => 
    mapping.article_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    mapping.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    mapping.category?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = {
    total: mappings.length,
    active: mappings.filter(m => m.is_active).length,
    withUnits: mappings.filter(m => m.unit_count > 0).length,
    totalUnits: mappings.reduce((sum, m) => sum + m.unit_count, 0),
  };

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
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Gesamt Produkte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Aktive Produkte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{stats.active}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Mit Verpackungseinheiten
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats.withUnits}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Gesamt Einheiten
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUnits}</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Dashboard */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" />
                Produktzuordnungen
              </CardTitle>
              <CardDescription>
                Business Central Produkte und ihre Verpackungseinheiten mit GTIN-Codes
              </CardDescription>
            </div>
            <Button onClick={handleRefresh} disabled={refreshing} variant="outline">
              <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Aktualisieren
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Suche nach Artikelnummer, Name oder Kategorie..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Product Mappings Table */}
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Artikelnummer</TableHead>
                  <TableHead>Produktname</TableHead>
                  <TableHead>Kategorie</TableHead>
                  <TableHead>Verpackungseinheiten</TableHead>
                  <TableHead>Letzte Sync</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMappings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      {searchTerm ? 'Keine Produkte gefunden' : 'Keine Produkte vorhanden'}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMappings.map((mapping) => (
                    <TableRow key={mapping.id}>
                      <TableCell>
                        {mapping.is_active ? (
                          <CheckCircle className="w-4 h-4 text-success" />
                        ) : (
                          <XCircle className="w-4 h-4 text-muted-foreground" />
                        )}
                      </TableCell>
                      <TableCell className="font-mono font-medium">
                        {mapping.article_number}
                      </TableCell>
                      <TableCell>{mapping.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{mapping.category || 'Keine'}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {mapping.units.map((unit, idx) => (
                            <div key={idx} className="flex items-center gap-2 text-sm">
                              <Badge variant="outline" className="font-mono text-xs">
                                {unit.unit_code}
                              </Badge>
                              <span className="text-muted-foreground">
                                {unit.quantity_per_unit} Stk
                              </span>
                              {unit.gtin && (
                                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Barcode className="w-3 h-3" />
                                  {unit.gtin}
                                </span>
                              )}
                            </div>
                          ))}
                          {mapping.units.length === 0 && (
                            <span className="text-sm text-muted-foreground">Keine Einheiten</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {mapping.synced_at 
                          ? new Date(mapping.synced_at).toLocaleDateString('de-DE', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : 'Nie'
                        }
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleSyncProduct(mapping.article_number)}
                          >
                            <RefreshCw className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            asChild
                          >
                            <a
                              href={`https://admin.shopify.com/store/riensch-und-held-a23w8/products`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
