import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { BCSidebar } from "@/components/bc/BCSidebar";
import { Building2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function BCLayout() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("");

  useEffect(() => {
    checkAccess();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const checkAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/", { replace: true });
        return;
      }

      // Check if user is admin - admins have automatic access
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();

      // Get user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle();

      // If admin, grant access automatically
      if (roleData) {
        setUserName(profile?.full_name || "");
        setHasAccess(true);
        setLoading(false);
        return;
      }

      // Check if user has any BC access
      const { data: accessData, error: accessError } = await supabase
        .from("user_bc_access")
        .select("module_key")
        .eq("user_id", user.id);

      if (accessError) {
        console.error("Error checking BC access:", accessError);
        setLoading(false);
        return;
      }

      if (!accessData || accessData.length === 0) {
        toast({
          title: "Zugriff verweigert",
          description: "Sie haben keine Business Central Berechtigungen.",
          variant: "destructive",
        });
        setLoading(false);
        setTimeout(() => navigate("/", { replace: true }), 1500);
        return;
      }

      setUserName(profile?.full_name || "");
      setHasAccess(true);
      setLoading(false);
    } catch (error) {
      console.error("BC access check error:", error);
      toast({
        title: "Fehler",
        description: "Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.",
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!hasAccess) return null;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-[#0078d4]/5 via-background to-[#008272]/5">
        <BCSidebar />
        
        <div className="flex-1 flex flex-col">
          {/* Header */}
          <header className="h-16 border-b bg-background/80 backdrop-blur-sm flex items-center px-6 gap-4 sticky top-0 z-10">
            <SidebarTrigger />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-3 flex-1">
              <Building2 className="h-6 w-6 text-[#0078d4]" />
              <div>
                <h1 className="text-xl font-bold">Business Central</h1>
                {userName && (
                  <p className="text-xs text-muted-foreground">
                    {userName}
                  </p>
                )}
              </div>
            </div>
            <Button variant="outline" onClick={handleLogout}>
              Abmelden
            </Button>
          </header>

          {/* Main Content */}
          <main className="flex-1 p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
