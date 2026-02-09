import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Package, FileText, MapPin, Archive, BookOpen, Truck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import EUDRProducts from "@/components/eudr/EUDRProducts";
import EUDRDDSStatements from "@/components/eudr/EUDRDDSStatements";
import EUDRLots from "@/components/eudr/EUDRLots";
import EUDRDashboard from "@/components/eudr/EUDRDashboard";
import EUDRDocumentation from "@/components/eudr/EUDRDocumentation";
import { DESADVTracking } from "@/components/eudr/DESADVTracking";

export default function EUDRTracking() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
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
          description: "Sie benötigen Admin-Rechte für EUDR Tracking.",
          variant: "destructive",
        });
        setLoading(false);
        setTimeout(() => navigate("/", { replace: true }), 1500);
        return;
      }

      setIsAdmin(true);
      setLoading(false);
    } catch (error) {
      console.error("Auth check error:", error);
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading EUDR Tracking...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">EUDR Compliance Tracking</h1>
              <p className="text-muted-foreground">
                EU Deforestation Regulation - Due Diligence System
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={handleLogout}>
            Abmelden
          </Button>
        </div>

        <Tabs defaultValue="dashboard" className="w-full">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="dashboard">
              <FileText className="w-4 h-4 mr-2" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="products">
              <Package className="w-4 h-4 mr-2" />
              Products
            </TabsTrigger>
            <TabsTrigger value="dds">
              <MapPin className="w-4 h-4 mr-2" />
              DDS Statements
            </TabsTrigger>
            <TabsTrigger value="lots">
              <Archive className="w-4 h-4 mr-2" />
              Lots & Batches
            </TabsTrigger>
            <TabsTrigger value="desadv">
              <Truck className="w-4 h-4 mr-2" />
              DESADV
            </TabsTrigger>
            <TabsTrigger value="documentation">
              <BookOpen className="w-4 h-4 mr-2" />
              Documentation
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-4">
            <EUDRDashboard />
          </TabsContent>

          <TabsContent value="products" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Product Master Data</CardTitle>
                <CardDescription>
                  Manage articles with HS/CN/TARIC codes for customs declarations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <EUDRProducts />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="dds" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Due Diligence Statements (DDS)</CardTitle>
                <CardDescription>
                  TRACES submissions with geodata and C717 references
                </CardDescription>
              </CardHeader>
              <CardContent>
                <EUDRDDSStatements />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="lots" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Lot Management</CardTitle>
                <CardDescription>
                  Track batches, link to DDS, manage FSC certificates and customs clearance
                </CardDescription>
              </CardHeader>
              <CardContent>
                <EUDRLots />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="desadv" className="space-y-4">
            <DESADVTracking />
          </TabsContent>

          <TabsContent value="documentation" className="space-y-4">
            <EUDRDocumentation />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
