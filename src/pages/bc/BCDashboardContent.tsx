import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  BookOpen, List, FileText, FolderTree, ArrowDownCircle, ArrowUpCircle,
  Building2, CheckSquare, FileSpreadsheet, CreditCard, Calculator,
  DollarSign, Users, Loader2, RefreshCw, Bot
} from "lucide-react";
import { toast } from "sonner";
import { CopilotIntegrationExplainer } from "@/components/bc/CopilotIntegrationExplainer";

const iconMap: Record<string, any> = {
  BookOpen, List, FileText, FolderTree, ArrowDownCircle, ArrowUpCircle,
  Building2, CheckSquare, FileSpreadsheet, CreditCard, Calculator,
  DollarSign, Users
};

interface BCModule {
  module_key: string;
  module_name: string;
  module_category: string;
  icon_name: string;
  description: string;
}

export default function BCDashboardContent() {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [modules, setModules] = useState<BCModule[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    loadModules();
  }, []);

  const loadModules = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // Check if user is admin
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (roleData) {
        setIsAdmin(true);
        const { data: moduleData } = await supabase
          .from("bc_modules")
          .select("*")
          .order("module_category", { ascending: true });

        setModules(moduleData || []);
      } else {
        // Get user's BC module access
        const { data: userAccess } = await supabase
          .from("user_bc_access")
          .select("module_key")
          .eq("user_id", session.user.id);

        if (!userAccess || userAccess.length === 0) {
          toast.info("Sie haben noch keine Business Central Module zugewiesen");
          return;
        }

        const moduleKeys = userAccess.map((a: any) => a.module_key);
        const { data: moduleData } = await supabase
          .from("bc_modules")
          .select("*")
          .in("module_key", moduleKeys)
          .order("module_category", { ascending: true });

        setModules(moduleData || []);
      }
    } catch (error) {
      console.error("Error loading modules:", error);
      toast.error("Fehler beim Laden der Module");
    } finally {
      setLoading(false);
    }
  };

  const handleManualSync = async () => {
    if (!isAdmin) {
      toast.error("Nur Administratoren können die Synchronisierung starten");
      return;
    }

    setSyncing(true);
    const toastId = toast.loading("Starte BC Synchronisierung...");
    
    try {
      const entityTypes = ['products', 'inventory', 'product-units', 'desadv'];
      const syncPromises = entityTypes.map(async (entityType) => {
        const { error } = await supabase.functions.invoke('bc-sync', {
          body: { entityType, syncType: 'incremental' }
        });
        
        if (error) {
          console.error(`Fehler bei ${entityType} Sync:`, error);
          return { entityType, success: false, error: error.message };
        }
        return { entityType, success: true };
      });

      const results = await Promise.all(syncPromises);
      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;

      if (failed === 0) {
        toast.success(
          `✓ BC Synchronisierung erfolgreich\n${successful} von ${entityTypes.length} Entitätstypen aktualisiert`,
          { id: toastId, duration: 5000 }
        );
      } else {
        const failedTypes = results
          .filter(r => !r.success)
          .map(r => r.entityType)
          .join(', ');
        toast.warning(
          `⚠ BC Synchronisierung teilweise erfolgreich\n${successful} erfolgreich, ${failed} fehlgeschlagen (${failedTypes})`,
          { id: toastId, duration: 7000 }
        );
      }
    } catch (error) {
      console.error("Sync error:", error);
      toast.error(
        "✗ BC Synchronisierung fehlgeschlagen\nBitte überprüfen Sie die Verbindung zu Business Central",
        { id: toastId, duration: 5000 }
      );
    } finally {
      setSyncing(false);
    }
  };

  const groupedModules = modules.reduce((acc, module) => {
    if (!acc[module.module_category]) {
      acc[module.module_category] = [];
    }
    acc[module.module_category].push(module);
    return acc;
  }, {} as Record<string, BCModule[]>);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sync Button for Admins */}
      {isAdmin && (
        <div className="flex justify-end">
          <Button 
            onClick={handleManualSync} 
            disabled={syncing}
            className="bg-[#0078d4] hover:bg-[#0078d4]/90"
          >
            {syncing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Synchronisiere...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                BC Sync
              </>
            )}
          </Button>
        </div>
      )}

      <Tabs defaultValue="modules" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="modules" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Module
          </TabsTrigger>
          <TabsTrigger value="copilot" className="flex items-center gap-2">
            <Bot className="h-4 w-4" />
            Copilot Integration
          </TabsTrigger>
        </TabsList>

        <TabsContent value="modules" className="mt-6">
          {/* Modules */}
          {modules.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Keine Module zugewiesen</CardTitle>
                <CardDescription>
                  Sie haben derzeit keinen Zugriff auf Business Central Module. 
                  Bitte wenden Sie sich an Ihren Administrator.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="space-y-8">
              {Object.entries(groupedModules).map(([category, categoryModules]) => (
                <div key={category}>
                  <div className="mb-4">
                    <h2 className="text-xl font-bold text-foreground">{category}</h2>
                    <div className="h-px bg-gradient-to-r from-[#0078d4]/30 via-[#008272]/30 to-transparent mt-2" />
                  </div>

                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryModules.map((module) => {
                      const Icon = iconMap[module.icon_name || 'FileText'];
                      return (
                        <Card 
                          key={module.module_key}
                          className="group hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer hover:border-[#0078d4]/50"
                        >
                          <CardHeader>
                            <div className="flex items-start gap-3">
                              <div className="w-10 h-10 rounded-lg bg-[#0078d4]/10 flex items-center justify-center flex-shrink-0 group-hover:bg-[#0078d4]/20 transition-colors">
                                <Icon className="w-5 h-5 text-[#0078d4]" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <CardTitle className="text-base mb-1">
                                  {module.module_name}
                                </CardTitle>
                                <CardDescription className="text-sm">
                                  {module.description}
                                </CardDescription>
                              </div>
                            </div>
                          </CardHeader>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="copilot" className="mt-6">
          <CopilotIntegrationExplainer />
        </TabsContent>
      </Tabs>
    </div>
  );
}
