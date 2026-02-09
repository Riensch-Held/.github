import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Download, Loader2, ShoppingCart } from "lucide-react";
import { SHOPIFY_STORE_PERMANENT_DOMAIN, SHOPIFY_API_VERSION } from "@/lib/shopify";

export const ShopifyOrderSync = () => {
  const [syncing, setSyncing] = useState(false);
  const { toast } = useToast();

  const fetchShopifyOrders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("Not authenticated");

    // Get Shopify access token from secrets
    const response = await fetch(
      `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/admin/api/${SHOPIFY_API_VERSION}/orders.json?status=any&limit=250`,
      {
        headers: {
          'X-Shopify-Access-Token': 'SHOPIFY_ACCESS_TOKEN', // This will be replaced by edge function
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Shopify API error: ${response.status}`);
    }

    const data = await response.json();
    return data.orders;
  };

  const syncOrders = async () => {
    setSyncing(true);
    try {
      toast({
        title: "Synchronisierung gestartet",
        description: "Shopify-Bestellungen werden geladen...",
      });

      // Call edge function to sync orders
      const { data, error } = await supabase.functions.invoke('sync-shopify-orders', {
        body: { action: 'sync' }
      });

      if (error) throw error;

      toast({
        title: "✓ Synchronisierung erfolgreich",
        description: `${data.synced} Bestellungen synchronisiert, ${data.failed} Fehler`,
      });

      // Trigger BC sync for pending orders
      if (data.synced > 0) {
        setTimeout(() => {
          toast({
            title: "BC-Übertragung gestartet",
            description: "Bestellungen werden zu Business Central übertragen...",
          });
        }, 1000);

        const { data: bcData, error: bcError } = await supabase.functions.invoke('process-shopify-orders-to-bc', {
          body: { processAll: false }
        });

        if (!bcError && bcData) {
          toast({
            title: "✓ BC-Übertragung abgeschlossen",
            description: `${bcData.successful} Bestellungen übertragen, ${bcData.failed} Fehler`,
          });
        }
      }
    } catch (error: any) {
      console.error('Sync error:', error);
      toast({
        title: "✗ Synchronisierung fehlgeschlagen",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Shopify Bestellungen
            </h3>
            <p className="text-sm text-muted-foreground">
              Synchronisiert Shopify-Bestellungen und überträgt sie zu Business Central
            </p>
          </div>
          <Button
            onClick={syncOrders}
            disabled={syncing}
            size="sm"
          >
            {syncing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Synchronisiere...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Bestellungen synchronisieren
              </>
            )}
          </Button>
        </div>
        
        <div className="text-xs text-muted-foreground space-y-1">
          <p>• Lädt neue Bestellungen aus Shopify</p>
          <p>• Speichert Bestellungen in der Datenbank</p>
          <p>• KI-Agent überträgt Bestellungen automatisch zu BC</p>
        </div>
      </div>
    </Card>
  );
};
