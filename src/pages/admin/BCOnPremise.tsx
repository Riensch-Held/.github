import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Server, Database, Brain, Activity } from "lucide-react";
import { ODataConfigManager } from "@/components/bc/ODataConfigManager";
import { ODataEndpointManager } from "@/components/bc/ODataEndpointManager";
import { AIQueryInterface } from "@/components/bc/AIQueryInterface";
import SyncScheduleManager from "@/components/bc/SyncScheduleManager";
import ScheduledSyncsOverview from "@/components/bc/ScheduledSyncsOverview";
import APILogsViewer from "@/components/bc/APILogsViewer";
import { supabase } from "@/integrations/supabase/client";

export default function BCOnPremise() {
  const [configs, setConfigs] = useState([]);

  useEffect(() => {
    loadConfigs();
  }, []);

  const loadConfigs = async () => {
    const { data } = await supabase
      .from('bc_odata_config')
      .select('id, config_name')
      .eq('is_active', true);
    setConfigs(data || []);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Server className="h-8 w-8" />
          Business Central On-Premise API
        </h1>
        <p className="text-muted-foreground mt-2">
          Custom API-Schicht für On-Premise BC mit OData v4 und KI-Integration
        </p>
      </div>

      <Tabs defaultValue="config" className="space-y-6">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="config">
            <Server className="h-4 w-4 mr-2" />
            Konfiguration
          </TabsTrigger>
          <TabsTrigger value="endpoints">
            <Database className="h-4 w-4 mr-2" />
            Endpoints
          </TabsTrigger>
          <TabsTrigger value="sync">
            <Activity className="h-4 w-4 mr-2" />
            Sync-Zeitpläne
          </TabsTrigger>
          <TabsTrigger value="overview">
            <Activity className="h-4 w-4 mr-2" />
            Sync-Übersicht
          </TabsTrigger>
          <TabsTrigger value="ai-query">
            <Brain className="h-4 w-4 mr-2" />
            KI-Abfrage
          </TabsTrigger>
          <TabsTrigger value="logs">
            <Activity className="h-4 w-4 mr-2" />
            API Logs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config">
          <ODataConfigManager />
        </TabsContent>

        <TabsContent value="endpoints">
          <ODataEndpointManager />
        </TabsContent>

        <TabsContent value="sync">
          <SyncScheduleManager />
        </TabsContent>

        <TabsContent value="overview">
          <ScheduledSyncsOverview />
        </TabsContent>

        <TabsContent value="ai-query">
          <AIQueryInterface configs={configs} />
        </TabsContent>

        <TabsContent value="logs">
          <APILogsViewer />
        </TabsContent>
      </Tabs>
    </div>
  );
}
