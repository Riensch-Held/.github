import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Server, Plus, Edit, Trash2, CheckCircle, XCircle, TestTube } from "lucide-react";
import { odataConfigSchema } from "@/lib/validationSchemas";

interface ODataConfig {
  id: string;
  config_name: string;
  base_url: string;
  company_name: string;
  auth_type: string;
  username: string;
  use_ntlm: boolean;
  is_active: boolean;
  is_on_premise: boolean;
  last_tested_at: string | null;
  last_test_success: boolean | null;
}

export const ODataConfigManager = () => {
  const [configs, setConfigs] = useState<ODataConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<ODataConfig | null>(null);
  const [testing, setTesting] = useState(false);

  const [formData, setFormData] = useState({
    config_name: '',
    base_url: '',
    company_name: '',
    auth_type: 'basic',
    username: '',
    use_ntlm: false,
    is_on_premise: true,
  });

  useEffect(() => {
    loadConfigs();
  }, []);

  const loadConfigs = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('bc_odata_config')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setConfigs(data || []);
    } catch (error) {
      console.error('Error loading configs:', error);
      toast.error('Fehler beim Laden der Konfigurationen');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    // Validate configuration
    try {
      odataConfigSchema.parse(formData);
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || 'Ungültige Konfiguration';
      toast.error(errorMessage);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (editingConfig) {
        const { error } = await supabase
          .from('bc_odata_config')
          .update({ ...formData, updated_at: new Date().toISOString() })
          .eq('id', editingConfig.id);

        if (error) throw error;
        toast.success('Konfiguration aktualisiert');
      } else {
        const { error } = await supabase
          .from('bc_odata_config')
          .insert({ ...formData, created_by: user?.id });

        if (error) throw error;
        toast.success('Konfiguration erstellt');
      }

      setDialogOpen(false);
      resetForm();
      await loadConfigs();
    } catch (error: any) {
      console.error('Save error:', error);
      toast.error(error.message || 'Fehler beim Speichern');
    }
  };

  const handleTest = async (config: ODataConfig) => {
    try {
      setTesting(true);
      
      const { data: { session } } = await supabase.auth.getSession();

      // Test with a simple OData query
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-odata-proxy`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            configId: config.id,
            method: 'GET',
            entitySet: '$metadata', // Query metadata to test connection
          }),
        }
      );

      const success = response.ok;

      // Update test results
      await supabase
        .from('bc_odata_config')
        .update({
          last_tested_at: new Date().toISOString(),
          last_test_success: success,
        })
        .eq('id', config.id);

      if (success) {
        toast.success('Verbindung erfolgreich getestet');
      } else {
        toast.error('Verbindungstest fehlgeschlagen');
      }

      await loadConfigs();
    } catch (error) {
      console.error('Test error:', error);
      toast.error('Fehler beim Testen der Verbindung');
    } finally {
      setTesting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Möchten Sie diese Konfiguration wirklich löschen?')) return;

    try {
      const { error } = await supabase
        .from('bc_odata_config')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Konfiguration gelöscht');
      await loadConfigs();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Fehler beim Löschen');
    }
  };

  const openEditDialog = (config: ODataConfig) => {
    setEditingConfig(config);
    setFormData({
      config_name: config.config_name,
      base_url: config.base_url,
      company_name: config.company_name,
      auth_type: config.auth_type,
      username: config.username,
      use_ntlm: config.use_ntlm,
      is_on_premise: config.is_on_premise,
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingConfig(null);
    setFormData({
      config_name: '',
      base_url: '',
      company_name: '',
      auth_type: 'basic',
      username: '',
      use_ntlm: false,
      is_on_premise: true,
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Server className="w-5 h-5" />
                OData API Konfigurationen
              </CardTitle>
              <CardDescription>
                Verwalten Sie Ihre Business Central OData v4 API Verbindungen
              </CardDescription>
            </div>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Neue Konfiguration
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Lade...</div>
            ) : configs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                Keine Konfigurationen vorhanden
              </div>
            ) : (
              configs.map((config) => (
                <div key={config.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10">
                      <Server className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{config.config_name}</h3>
                        <Badge variant={config.is_active ? "default" : "secondary"}>
                          {config.is_active ? "Aktiv" : "Inaktiv"}
                        </Badge>
                        {config.is_on_premise && (
                          <Badge variant="outline">On-Premise</Badge>
                        )}
                        {config.last_test_success !== null && (
                          <Badge variant={config.last_test_success ? "default" : "destructive"}>
                            {config.last_test_success ? (
                              <><CheckCircle className="w-3 h-3 mr-1" /> Test OK</>
                            ) : (
                              <><XCircle className="w-3 h-3 mr-1" /> Test fehlgeschlagen</>
                            )}
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {config.base_url} • {config.company_name}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Auth: {config.auth_type} • User: {config.username}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleTest(config)}
                      disabled={testing}
                    >
                      <TestTube className="w-4 h-4 mr-2" />
                      Testen
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEditDialog(config)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(config.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Configuration Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(open) => {
        setDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingConfig ? 'Konfiguration bearbeiten' : 'Neue OData Konfiguration'}
            </DialogTitle>
            <DialogDescription>
              Konfigurieren Sie die Verbindung zu Ihrer Business Central OData API
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Konfigurations-Name</Label>
                <Input
                  value={formData.config_name}
                  onChange={(e) => setFormData({ ...formData, config_name: e.target.value })}
                  placeholder="z.B. Prod BC Server"
                />
              </div>

              <div className="space-y-2">
                <Label>Firmenname</Label>
                <Input
                  value={formData.company_name}
                  onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  placeholder="z.B. CRONUS Deutschland GmbH"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Base URL</Label>
              <Input
                value={formData.base_url}
                onChange={(e) => setFormData({ ...formData, base_url: e.target.value })}
                placeholder="https://bc-server:7048/BC200"
              />
              <p className="text-xs text-muted-foreground">
                On-Premise: https://server:port/instance | Cloud: https://api.businesscentral.dynamics.com/v2.0
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Authentifizierung</Label>
                <Select value={formData.auth_type} onValueChange={(value) => setFormData({ ...formData, auth_type: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="basic">Basic Auth</SelectItem>
                    <SelectItem value="ntlm">Windows (NTLM)</SelectItem>
                    <SelectItem value="oauth">OAuth 2.0</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Benutzername</Label>
                <Input
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="DOMAIN\\username"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <Label>On-Premise Installation</Label>
                <p className="text-sm text-muted-foreground">
                  Aktivieren für On-Premise BC Server
                </p>
              </div>
              <Switch
                checked={formData.is_on_premise}
                onCheckedChange={(checked) => setFormData({ ...formData, is_on_premise: checked })}
              />
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div>
                <Label>NTLM Authentifizierung</Label>
                <p className="text-sm text-muted-foreground">
                  Verwenden Sie Windows-Authentifizierung
                </p>
              </div>
              <Switch
                checked={formData.use_ntlm}
                onCheckedChange={(checked) => setFormData({ ...formData, use_ntlm: checked })}
              />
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
