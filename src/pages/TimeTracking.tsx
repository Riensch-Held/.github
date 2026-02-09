import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Clock, Stethoscope, Hospital, Plane, Receipt } from "lucide-react";
import FlexitimeForm from "@/components/timetracking/FlexitimeForm";
import SickLeaveForm from "@/components/timetracking/SickLeaveForm";
import DoctorVisitForm from "@/components/timetracking/DoctorVisitForm";
import BusinessTripForm from "@/components/timetracking/BusinessTripForm";
import TravelExpenseForm from "@/components/timetracking/TravelExpenseForm";
import TravelExpenseApproval from "@/components/timetracking/TravelExpenseApproval";
import TravelExpenseReport from "@/components/timetracking/TravelExpenseReport";
import TimeTrackingHistory from "@/components/timetracking/TimeTrackingHistory";

export default function TimeTracking() {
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
        navigate("/");
        return;
      }

      // Check if user is admin
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin");

      setIsAdmin(roles && roles.length > 0);
      setLoading(false);
    } catch (error) {
      navigate("/");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Zeiterfassung</h1>
            <p className="text-muted-foreground">Verwalten Sie Ihre Arbeitszeiten und Abwesenheiten</p>
          </div>
        </div>

        <Tabs defaultValue="flexitime" className="space-y-6">
          <TabsList className={`grid w-full ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'}`}>
            <TabsTrigger value="flexitime">
              <Clock className="h-4 w-4 mr-2" />
              Gleitzeit
            </TabsTrigger>
            <TabsTrigger value="sick">
              <Hospital className="h-4 w-4 mr-2" />
              Krankheit
            </TabsTrigger>
            <TabsTrigger value="doctor">
              <Stethoscope className="h-4 w-4 mr-2" />
              Arztbesuch
            </TabsTrigger>
            <TabsTrigger value="trip">
              <Plane className="h-4 w-4 mr-2" />
              Dienstreise
            </TabsTrigger>
            <TabsTrigger value="expense">
              <Receipt className="h-4 w-4 mr-2" />
              Reisekosten
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="approval">
                Genehmigung
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="flexitime" className="space-y-6">
            <FlexitimeForm />
            <TimeTrackingHistory type="flexitime" />
          </TabsContent>

          <TabsContent value="sick" className="space-y-6">
            <SickLeaveForm />
            <TimeTrackingHistory type="sick_leave" />
          </TabsContent>

          <TabsContent value="doctor" className="space-y-6">
            <DoctorVisitForm />
            <TimeTrackingHistory type="doctor_visit" />
          </TabsContent>

          <TabsContent value="trip" className="space-y-6">
            <BusinessTripForm />
            <TimeTrackingHistory type="business_trip" />
          </TabsContent>

          <TabsContent value="expense" className="space-y-6">
            <TravelExpenseForm />
            <TravelExpenseReport />
          </TabsContent>

          {isAdmin && (
            <TabsContent value="approval">
              <TravelExpenseApproval />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}
