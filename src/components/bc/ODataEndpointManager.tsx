import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Database, Plus, Edit, Trash2, Play } from "lucide-react";

interface ApiEndpoint {
  id: string;
  config_id: string;
  endpoint_name: string;
  entity_set: string;
  description: string;
  table_name: string;
  page_type: string;
  is_custom: boolean;
  is_active: boolean;
}

interface ODataConfig {
  id: string;
  config_name: string;
}

export const ODataEndpointManager = () => {
  const [endpoints, setEndpoints] = useState<ApiEndpoint[]>([]);
  const [configs, setConfigs] = useState<ODataConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEndpoint, setEditingEndpoint] = useState<ApiEndpoint | null>(null);

  const [formData, setFormData] = useState({
    config_id: '',
    endpoint_name: '',
    entity_set: '',
    description: '',
    table_name: '',
    page_type: 'API',
    is_custom: false,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const [endpointsRes, configsRes] = await Promise.all([
        supabase.from('bc_api_endpoints').select('*').order('endpoint_name'),
        supabase.from('bc_odata_config').select('id, config_name').eq('is_active', true),
      ]);

      if (endpointsRes.error) throw endpointsRes.error;
      if (configsRes.error) throw configsRes.error;

      setEndpoints(endpointsRes.data || []);
      setConfigs(configsRes.data || []);
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      if (editingEndpoint) {
        const { error } = await supabase
          .from('bc_api_endpoints')
          .update(formData)
          .eq('id', editingEndpoint.id);

        if (error) throw error;
        toast.success('Endpoint aktualisiert');
      } else {
        const { error } = await supabase
          .from('bc_api_endpoints')
          .insert(formData);

        if (error) throw error;
        toast.success('Endpoint erstellt');
      }

      setDialogOpen(false);
      resetForm();
      await loadData();
    } catch (error: any) {
      console.error('Save error:', error);
      toast.error(error.message || 'Fehler beim Speichern');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Möchten Sie diesen Endpoint wirklich löschen?')) return;

    try {
      const { error } = await supabase
        .from('bc_api_endpoints')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Endpoint gelöscht');
      await loadData();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Fehler beim Löschen');
    }
  };

  const openEditDialog = (endpoint: ApiEndpoint) => {
    setEditingEndpoint(endpoint);
    setFormData({
      config_id: endpoint.config_id,
      endpoint_name: endpoint.endpoint_name,
      entity_set: endpoint.entity_set,
      description: endpoint.description || '',
      table_name: endpoint.table_name || '',
      page_type: endpoint.page_type || 'API',
      is_custom: endpoint.is_custom,
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingEndpoint(null);
    setFormData({
      config_id: configs[0]?.id || '',
      endpoint_name: '',
      entity_set: '',
      description: '',
      table_name: '',
      page_type: 'API',
      is_custom: false,
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="w-5 h-5" />
                API Endpoints
              </CardTitle>
              <CardDescription>
                Verwalten Sie BC API Pages und EntitySets
              </CardDescription>
            </div>
            <Button onClick={() => setDialogOpen(true)} disabled={configs.length === 0}>
              <Plus className="w-4 h-4 mr-2" />
              Neuer Endpoint
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {configs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Bitte erstellen Sie zuerst eine OData-Konfiguration
            </div>
          ) : (
            <div className="space-y-3">
              {loading ? (
                <div className="text-center py-8 text-muted-foreground">Lade...</div>
              ) : endpoints.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Keine Endpoints vorhanden
                </div>
              ) : (
                endpoints.map((endpoint) => (
                  <div key={endpoint.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{endpoint.endpoint_name}</h3>
                        <Badge variant="outline">{endpoint.entity_set}</Badge>
                        {endpoint.is_custom && (
                          <Badge>Custom</Badge>
                        )}
                        {!endpoint.is_active && (
                          <Badge variant="secondary">Inaktiv</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {endpoint.description || 'Keine Beschreibung'}
                      </p>
                      {endpoint.table_name && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Tabelle: {endpoint.table_name} • Type: {endpoint.page_type}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="ghost" onClick={() => openEditDialog(endpoint)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(endpoint.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={(open) => {
        setDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingEndpoint ? 'Endpoint bearbeiten' : 'Neuer API Endpoint'}
            </DialogTitle>
            <DialogDescription>
              Konfigurieren Sie eine BC API Page oder einen EntitySet
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Konfiguration</Label>
              <Select value={formData.config_id} onValueChange={(value) => setFormData({ ...formData, config_id: value })}>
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

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Endpoint Name</Label>
                <Input
                  value={formData.endpoint_name}
                  onChange={(e) => setFormData({ ...formData, endpoint_name: e.target.value })}
                  placeholder="z.B. Customer API"
                />
              </div>

              <div className="space-y-2">
                <Label>EntitySet</Label>
                <Input
                  value={formData.entity_set}
                  onChange={(e) => setFormData({ ...formData, entity_set: e.target.value })}
                  placeholder="z.B. Customer"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Beschreibung</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Beschreibung des Endpoints"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tabellenname (optional)</Label>
                <Input
                  value={formData.table_name}
                  onChange={(e) => setFormData({ ...formData, table_name: e.target.value })}
                  placeholder="z.B. Customer"
                />
              </div>

              <div className="space-y-2">
                <Label>Page Type</Label>
                <Select value={formData.page_type} onValueChange={(value) => setFormData({ ...formData, page_type: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="API">API Page</SelectItem>
                    <SelectItem value="List">List Page</SelectItem>
                    <SelectItem value="Card">Card Page</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setDialogOpen(false);
              resetForm();
            }}>
              Abbrechen
            </Button>
            <Button onClick={handleSave}>
              Speichern
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
