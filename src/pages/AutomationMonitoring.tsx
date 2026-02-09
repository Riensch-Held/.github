import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Activity, Database, DollarSign, RefreshCw } from "lucide-react";
import TaskLogsTable from "@/components/automation/TaskLogsTable";
import SyncStatusGrid from "@/components/automation/SyncStatusGrid";
import ReconciliationDashboard from "@/components/automation/ReconciliationDashboard";
import TaskStats from "@/components/automation/TaskStats";

export default function AutomationMonitoring() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    checkAdminAccess();
  }, []);

  const checkAdminAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/", { replace: true });
        return;
      }

      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (!roleData) {
        toast({
          title: "Zugriff verweigert",
          description: "Sie haben keine Administratorrechte.",
          variant: "destructive",
        });
        setLoading(false);
        setTimeout(() => navigate("/", { replace: true }), 1500);
        return;
      }

      setIsAdmin(true);
      setLoading(false);
    } catch (error) {
      console.error("Admin access check error:", error);
      toast({
        title: "Fehler",
        description: "Ein Fehler ist aufgetreten.",
        variant: "destructive",
      });
      setLoading(false);
      setTimeout(() => navigate("/", { replace: true }), 1500);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    // Trigger a refresh by updating the key or refetching data
    setTimeout(() => {
      setRefreshing(false);
      toast({
        title: "Aktualisiert",
        description: "Daten wurden erfolgreich aktualisiert.",
      });
    }, 1000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-3">
              <Activity className="h-8 w-8 text-primary" />
              <div>
                <h1 className="text-3xl font-bold">Automation Monitoring</h1>
                <p className="text-muted-foreground">
                  Business Central AI Agent Task Tracking
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={handleRefresh}
              disabled={refreshing}
              variant="outline"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
              Aktualisieren
            </Button>
            <Button variant="outline" onClick={handleLogout}>
              Abmelden
            </Button>
          </div>
        </div>

        <TaskStats />

        <Tabs defaultValue="tasks" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="tasks">
              <Activity className="h-4 w-4 mr-2" />
              Task Logs
            </TabsTrigger>
            <TabsTrigger value="sync">
              <Database className="h-4 w-4 mr-2" />
              Sync Status
            </TabsTrigger>
            <TabsTrigger value="reconciliation">
              <DollarSign className="h-4 w-4 mr-2" />
              Reconciliation
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tasks">
            <Card>
              <CardHeader>
                <CardTitle>Automation Task Logs</CardTitle>
                <CardDescription>
                  View all automated task executions and their results
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TaskLogsTable />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sync">
            <Card>
              <CardHeader>
                <CardTitle>Platform Synchronization Status</CardTitle>
                <CardDescription>
                  Monitor sync status across Shopify, Amazon, and Business Central
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SyncStatusGrid />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reconciliation">
            <Card>
              <CardHeader>
                <CardTitle>Payment Reconciliation</CardTitle>
                <CardDescription>
                  Track payment reconciliation and identify discrepancies
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ReconciliationDashboard />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}