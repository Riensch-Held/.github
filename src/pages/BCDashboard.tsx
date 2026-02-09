import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  BookOpen, List, FileText, FolderTree, ArrowDownCircle, ArrowUpCircle,
  Building2, CheckSquare, FileSpreadsheet, CreditCard, Calculator,
  DollarSign, Users, LogOut, Loader2, RefreshCw
} from "lucide-react";
import { toast } from "sonner";
import SyncHistoryLog from "@/components/bc/SyncHistoryLog";
import ShopifyImageSync from "@/components/bc/ShopifyImageSync";
import { ShopifyOrderSync } from "@/components/bc/ShopifyOrderSync";
import { ShopifyOrdersDashboard } from "@/components/bc/ShopifyOrdersDashboard";
import { ShopifySchedulerMonitor } from "@/components/bc/ShopifySchedulerMonitor";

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

interface UserAccess {
  module_key: string;
}

export default function BCDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [modules, setModules] = useState<BCModule[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        navigate("/");
        return;
      }

      // Get user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .single();

      setUserProfile(profile);

      // Check if user is admin - admins see all modules
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (roleData) {
        // Admin sees all BC modules
        setIsAdmin(true);
        const { data: moduleData, error: moduleError } = await supabase
          .from("bc_modules")
          .select("*")
          .order("module_category", { ascending: true });

        if (moduleError) throw moduleError;
        setModules(moduleData || []);
        setLoading(false);
        return;
      }

      // Get user's BC module access
      const { data: userAccess, error: accessError } = await supabase
        .from("user_bc_access")
        .select("module_key")
        .eq("user_id", session.user.id);

      if (accessError) throw accessError;

      if (!userAccess || userAccess.length === 0) {
        toast.info("Sie haben noch keine Business Central Module zugewiesen");
        setLoading(false);
        return;
      }

      // Get module details
      const moduleKeys = userAccess.map((a: UserAccess) => a.module_key);
      const { data: moduleData, error: moduleError } = await supabase
        .from("bc_modules")
        .select("*")
        .in("module_key", moduleKeys)
        .order("module_category", { ascending: true });

      if (moduleError) throw moduleError;

      setModules(moduleData || []);
    } catch (error) {
      console.error("Error loading BC dashboard:", error);
      toast.error("Fehler beim Laden des Dashboards");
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
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Nicht authentifiziert", { id: toastId });
        return;
      }

      // Trigger sync for all entity types
      const entityTypes = ['products', 'inventory', 'product-units', 'desadv'];
      const syncPromises = entityTypes.map(async (entityType) => {
        const { error } = await supabase.functions.invoke('bc-sync', {
          body: {
            entityType,
            syncType: 'incremental'
          }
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

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/");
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
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b border-border">
        <div className="container mx-auto px-8 py-6 flex items-center justify-between">
          <div>
            <div className="inline-block mb-2 px-3 py-1 bg-[#0078d4]/10 rounded-full border border-[#0078d4]/20">
              <span className="text-[#0078d4] font-semibold text-sm">Microsoft Dynamics 365</span>
            </div>
            <h1 className="text-2xl font-bold text-foreground">Business Central</h1>
            {userProfile && (
              <p className="text-sm text-muted-foreground mt-1">
                Willkommen, {userProfile.full_name}
              </p>
            )}
          </div>
          <div className="flex gap-3">
            {isAdmin && (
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
            )}
            <Button variant="outline" onClick={handleSignOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Abmelden
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-8 py-12">
        {/* Sync History and Shopify sections for Admins */}
        {isAdmin && (
          <div className="space-y-8 mb-12">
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
            <ShopifyImageSync />
            <ShopifyOrderSync />
            <ShopifyOrdersDashboard />
            <SyncHistoryLog />
          </div>
        )}
        {modules.length === 0 ? (
          <Card className="max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle>Keine Module zugewiesen</CardTitle>
              <CardDescription>
                Sie haben derzeit keinen Zugriff auf Business Central Module. 
                Bitte wenden Sie sich an Ihren Administrator.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="space-y-12">
            {Object.entries(groupedModules).map(([category, categoryModules]) => (
              <div key={category}>
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-foreground mb-2">{category}</h2>
                  <div className="h-px bg-gradient-to-r from-[#0078d4]/30 via-[#008272]/30 to-transparent" />
                </div>

                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {categoryModules.map((module) => {
                    const Icon = iconMap[module.icon_name || 'FileText'];
                    return (
                      <Card 
                        key={module.module_key}
                        className="group hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer border-border hover:border-[#0078d4]/50"
                      >
                        <CardHeader>
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-lg bg-[#0078d4]/10 flex items-center justify-center flex-shrink-0 group-hover:bg-[#0078d4]/20 transition-colors">
                              <Icon className="w-6 h-6 text-[#0078d4]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <CardTitle className="text-lg mb-1 break-words">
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
      </main>
    </div>
  );
}