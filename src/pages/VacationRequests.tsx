import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft } from "lucide-react";
import VacationRequestForm from "@/components/vacation/VacationRequestForm";
import VacationHistory from "@/components/vacation/VacationHistory";

const VacationRequests = () => {
  const navigate = useNavigate();

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/5 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Urlaubs-Management</h1>
            <p className="text-muted-foreground">Verwalten Sie Ihre Urlaubsanträge</p>
          </div>
        </div>

        <Tabs defaultValue="new" className="space-y-6">
          <TabsList>
            <TabsTrigger value="new">Neuer Antrag</TabsTrigger>
            <TabsTrigger value="requests">Urlaubsanträge</TabsTrigger>
          </TabsList>

          <TabsContent value="new">
            <Card>
              <CardHeader>
                <CardTitle>Urlaubsantrag stellen</CardTitle>
                <CardDescription>
                  Wählen Sie den gewünschten Zeitraum für Ihren Urlaub
                </CardDescription>
              </CardHeader>
              <CardContent>
                <VacationRequestForm />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="requests" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Meine Urlaubsanträge</CardTitle>
                <CardDescription>
                  Übersicht über alle Ihre Urlaubsanträge
                </CardDescription>
              </CardHeader>
              <CardContent>
                <VacationHistory />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default VacationRequests;
