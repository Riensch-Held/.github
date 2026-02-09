import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Store, Trash2, Save, ExternalLink } from "lucide-react";

interface ShopifyStore {
  id: string;
  store_name: string;
  store_domain: string;
  permanent_domain: string;
  storefront_token: string | null;
  admin_token_secret_name: string | null;
  currency: string;
  country: string;
  is_active: boolean;
  sync_enabled: boolean;
  last_sync_at: string | null;
}

export const ShopifyStoreManager = () => {
  const [stores, setStores] = useState<ShopifyStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newStore, setNewStore] = useState({
    store_name: '',
    store_domain: '',
    permanent_domain: '',
    storefront_token: '',
    admin_token_secret_name: '',
    currency: 'EUR',
    country: 'DE',
  });

  useEffect(() => {
    loadStores();
  }, []);

  const loadStores = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('shopify_stores')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setStores(data || []);
    } catch (error: any) {
      toast.error('Fehler beim Laden der Stores: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddStore = async () => {
    if (!newStore.store_name || !newStore.permanent_domain) {
      toast.error('Bitte füllen Sie mindestens Store Name und Permanent Domain aus');
      return;
    }

    try {
      const { error } = await supabase
        .from('shopify_stores')
        .insert([newStore]);

      if (error) throw error;

      toast.success('Store hinzugefügt');
      setShowAddForm(false);
      setNewStore({
        store_name: '',
        store_domain: '',
        permanent_domain: '',
        storefront_token: '',
        admin_token_secret_name: '',
        currency: 'EUR',
        country: 'DE',
      });
      loadStores();
    } catch (error: any) {
      toast.error('Fehler: ' + error.message);
    }
  };

  const toggleStoreActive = async (storeId: string, currentState: boolean) => {
    try {
      const { error } = await supabase
        .from('shopify_stores')
        .update({ is_active: !currentState })
        .eq('id', storeId);

      if (error) throw error;
      toast.success('Store-Status aktualisiert');
      loadStores();
    } catch (error: any) {
      toast.error('Fehler: ' + error.message);
    }
  };

  const toggleSyncEnabled = async (storeId: string, currentState: boolean) => {
    try {
      const { error } = await supabase
        .from('shopify_stores')
        .update({ sync_enabled: !currentState })
        .eq('id', storeId);

      if (error) throw error;
      toast.success('Sync-Status aktualisiert');
      loadStores();
    } catch (error: any) {
      toast.error('Fehler: ' + error.message);
    }
  };

  const deleteStore = async (storeId: string) => {
    if (!confirm('Store wirklich löschen?')) return;

    try {
      const { error } = await supabase
        .from('shopify_stores')
        .delete()
        .eq('id', storeId);

      if (error) throw error;
      toast.success('Store gelöscht');
      loadStores();
    } catch (error: any) {
      toast.error('Fehler: ' + error.message);
    }
  };

  if (loading) {
    return <div>Lade Stores...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Store className="w-5 h-5" />
                Shopify Stores
              </CardTitle>
              <CardDescription>
                Verwalten Sie Ihre Shopify Store Verbindungen (Europe & North America)
                <br />
                <span className="text-xs text-muted-foreground">
                  Hinweis: Shopify-Lagerbestände werden nicht synchronisiert. Nur Bestelldaten werden verwendet.
                </span>
              </CardDescription>
            </div>
            <Button onClick={() => setShowAddForm(!showAddForm)}>
              <Plus className="w-4 h-4 mr-2" />
              Store hinzufügen
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {showAddForm && (
            <div className="p-4 border rounded-lg space-y-4 bg-muted/50">
              <h3 className="font-medium">Neuer Store</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Store Name *</Label>
                  <Input
                    value={newStore.store_name}
                    onChange={(e) => setNewStore({ ...newStore, store_name: e.target.value })}
                    placeholder="z.B. Finum Shop Europe"
                  />
                </div>
                <div>
                  <Label>Store Domain</Label>
                  <Input
                    value={newStore.store_domain}
                    onChange={(e) => setNewStore({ ...newStore, store_domain: e.target.value })}
                    placeholder="z.B. finumb2b.eu"
                  />
                </div>
                <div>
                  <Label>Permanent Domain * (.myshopify.com)</Label>
                  <Input
                    value={newStore.permanent_domain}
                    onChange={(e) => setNewStore({ ...newStore, permanent_domain: e.target.value })}
                    placeholder="z.B. finum-europe.myshopify.com"
                  />
                </div>
                <div>
                  <Label>Storefront Access Token</Label>
                  <Input
                    type="password"
                    value={newStore.storefront_token}
                    onChange={(e) => setNewStore({ ...newStore, storefront_token: e.target.value })}
                    placeholder="Shopify Storefront Token"
                  />
                </div>
                <div>
                  <Label>Admin Token Secret Name</Label>
                  <Input
                    value={newStore.admin_token_secret_name}
                    onChange={(e) => setNewStore({ ...newStore, admin_token_secret_name: e.target.value })}
                    placeholder="z.B. SHOPIFY_ADMIN_TOKEN_EU"
                  />
                </div>
                <div>
                  <Label>Währung</Label>
                  <Input
                    value={newStore.currency}
                    onChange={(e) => setNewStore({ ...newStore, currency: e.target.value })}
                    placeholder="EUR"
                  />
                </div>
                <div>
                  <Label>Land</Label>
                  <Input
                    value={newStore.country}
                    onChange={(e) => setNewStore({ ...newStore, country: e.target.value })}
                    placeholder="DE"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={handleAddStore}>
                  <Save className="w-4 h-4 mr-2" />
                  Speichern
                </Button>
                <Button variant="outline" onClick={() => setShowAddForm(false)}>
                  Abbrechen
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {stores.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Store className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Noch keine Stores konfiguriert</p>
                <p className="text-sm">Fügen Sie Ihre Shopify Stores hinzu (Europe & North America)</p>
              </div>
            ) : (
              stores.map((store) => (
                <div key={store.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-medium">{store.store_name}</h3>
                        {store.is_active ? (
                          <Badge variant="default">Aktiv</Badge>
                        ) : (
                          <Badge variant="secondary">Inaktiv</Badge>
                        )}
                        {store.sync_enabled && (
                          <Badge variant="outline">Order Sync</Badge>
                        )}
                      </div>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">Domain:</span>
                          <a 
                            href={`https://${store.store_domain}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 hover:text-foreground"
                          >
                            {store.store_domain}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div>
                          <span className="font-medium">Shopify:</span> {store.permanent_domain}
                        </div>
                        <div>
                          <span className="font-medium">Währung:</span> {store.currency} | {store.country}
                        </div>
                        {store.last_sync_at && (
                          <div>
                            <span className="font-medium">Letzter Sync:</span>{' '}
                            {new Date(store.last_sync_at).toLocaleString('de-DE')}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <Label className="text-xs">Aktiv</Label>
                        <Switch
                          checked={store.is_active}
                          onCheckedChange={() => toggleStoreActive(store.id, store.is_active)}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Label className="text-xs">Order Sync</Label>
                        <Switch
                          checked={store.sync_enabled}
                          onCheckedChange={() => toggleSyncEnabled(store.id, store.sync_enabled)}
                        />
                      </div>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteStore(store.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
