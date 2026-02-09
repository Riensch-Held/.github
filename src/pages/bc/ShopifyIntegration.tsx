import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ShopifySchedulerMonitor } from "@/components/bc/ShopifySchedulerMonitor";
import ShopifyImageSync from "@/components/bc/ShopifyImageSync";
import { ShopifyOrderSync } from "@/components/bc/ShopifyOrderSync";
import { ShopifyOrdersDashboard } from "@/components/bc/ShopifyOrdersDashboard";
import SyncHistoryLog from "@/components/bc/SyncHistoryLog";
import { BCMonitoringDashboard } from "@/components/bc/BCMonitoringDashboard";
import { ShopifyStoreManager } from "@/components/bc/ShopifyStoreManager";
import { IntegrationDiagnostics } from "@/components/bc/IntegrationDiagnostics";
import { ShopifySyncMonitor } from "@/components/bc/ShopifySyncMonitor";
import { Badge } from "@/components/ui/badge";
import { Building2, Mail, FolderTree } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

export default function ShopifyIntegration() {
  const [bcConfig, setBcConfig] = useState<any>(null);

  useEffect(() => {
    const loadBCConfig = async () => {
      const { data } = await supabase
        .from('bc_connection_config')
        .select('*')
        .eq('is_active', true)
        .single();
      
      if (data) {
        setBcConfig(data);
      }
    };
    loadBCConfig();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold mb-2">Shopify Integration</h1>
        <p className="text-muted-foreground">
          Verwalten Sie die Synchronisierung zwischen Shopify und Business Central für Finum Shop Europe & Finum North America Corp.
        </p>
      </div>

      {bcConfig && (
        <Card className="border-[#0078d4]/30 bg-gradient-to-br from-[#0078d4]/5 to-transparent">
          <CardHeader>
            <CardTitle className="text-[#0078d4]">Business Central Konfiguration</CardTitle>
            <CardDescription>Aktuelle Verbindungseinstellungen für Shopify-Synchronisierung</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Firma</p>
                  <p className="font-medium">{bcConfig.company_name || 'Riensch&Held GmbH & Co. KG'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Verwaltung</p>
                  <p className="font-medium">{bcConfig.management_email || 'e.justus@riensch.de'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <FolderTree className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Zielordner</p>
                  <p className="font-medium">{bcConfig.shopify_folder_path || 'Shopify Orders'}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="monitor" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="monitor">Live Monitor</TabsTrigger>
          <TabsTrigger value="overview">Übersicht</TabsTrigger>
          <TabsTrigger value="stores">Stores</TabsTrigger>
          <TabsTrigger value="diagnostics">Diagnose</TabsTrigger>
          <TabsTrigger value="orders">Bestellungen</TabsTrigger>
          <TabsTrigger value="sync">Synchronisation</TabsTrigger>
        </TabsList>

        <TabsContent value="monitor" className="space-y-6">
          <ShopifySyncMonitor />
        </TabsContent>

        <TabsContent value="overview" className="space-y-6">
          <BCMonitoringDashboard />
          
          <Card>
            <CardHeader>
              <CardTitle>Shopify Order Sync Scheduler</CardTitle>
              <CardDescription>
                Überwachung des automatischen Schedulers für Shopify-Bestellungen
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ShopifySchedulerMonitor />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stores" className="space-y-6">
          <ShopifyStoreManager />
        </TabsContent>

        <TabsContent value="diagnostics" className="space-y-6">
          <IntegrationDiagnostics />
        </TabsContent>

        <TabsContent value="orders" className="space-y-6">
          <ShopifyOrdersDashboard />
        </TabsContent>

        <TabsContent value="sync" className="space-y-6">
          <ShopifyImageSync />
          <ShopifyOrderSync />
          <SyncHistoryLog />
        </TabsContent>
      </Tabs>
    </div>
  );
}
