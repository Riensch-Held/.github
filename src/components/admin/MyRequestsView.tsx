import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle, XCircle } from "lucide-react";
import { format } from "date-fns";

interface AssignedRequest {
  id: string;
  type: string;
  employee_name: string;
  employee_department: string;
  status: string;
  created_at: string;
  start_date?: string;
  end_date?: string;
  reason?: string;
  amount?: number;
  description?: string;
  user_id: string;
}

export default function MyRequestsView() {
  const [requests, setRequests] = useState<AssignedRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchAssignedRequests();
  }, []);

  const fetchAssignedRequests = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setCurrentUserId(user.id);

      // Fetch vacation requests assigned to this admin
      const { data: vacationRequests, error: vacError } = await supabase
        .from("vacation_requests")
        .select("*")
        .eq("assigned_to", user.id)
        .eq("status", "pending");

      if (vacError) throw vacError;

      // Fetch business trips assigned to this admin
      const { data: businessTrips, error: btError } = await supabase
        .from("business_trips")
        .select("*")
        .eq("assigned_to", user.id)
        .eq("status", "pending");

      if (btError) throw btError;

      // Fetch travel expenses (no assigned_to, but show all pending)
      const { data: expenses, error: expError } = await supabase
        .from("travel_expenses")
        .select("*")
        .eq("status", "pending");

      if (expError) throw expError;

      // Get unique user IDs and fetch profiles
      const userIds = [
        ...(vacationRequests || []).map(r => r.user_id),
        ...(businessTrips || []).map(r => r.user_id),
        ...(expenses || []).map(r => r.user_id),
      ].filter((v, i, a) => a.indexOf(v) === i);

      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, department")
        .in("id", userIds.length > 0 ? userIds : ['00000000-0000-0000-0000-000000000000']);

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      // Transform data
      const allRequests: AssignedRequest[] = [
        ...(vacationRequests || []).map(req => {
          const profile = profileMap.get(req.user_id);
          return {
            id: req.id,
            type: "Urlaub",
            employee_name: profile?.full_name || "Unknown",
            employee_department: profile?.department || "Unknown",
            status: req.status,
            created_at: req.created_at,
            start_date: req.start_date,
            end_date: req.end_date,
            reason: req.reason || "",
            user_id: req.user_id,
          };
        }),
        ...(businessTrips || []).map(req => {
          const profile = profileMap.get(req.user_id);
          return {
            id: req.id,
            type: "Dienstreise",
            employee_name: profile?.full_name || "Unknown",
            employee_department: profile?.department || "Unknown",
            status: req.status,
            created_at: req.created_at,
            start_date: req.start_date,
            end_date: req.end_date,
            reason: `${req.purpose} - ${req.destination}`,
            user_id: req.user_id,
          };
        }),
        ...(expenses || []).map(req => {
          const profile = profileMap.get(req.user_id);
          return {
            id: req.id,
            type: "Reisekosten",
            employee_name: profile?.full_name || "Unknown",
            employee_department: profile?.department || "Unknown",
            status: req.status,
            created_at: req.created_at,
            amount: req.amount,
            description: req.description || "",
            user_id: req.user_id,
          };
        }),
      ];

      setRequests(allRequests.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ));
    } catch (error) {
      console.error("Error fetching requests:", error);
      toast({
        title: "Fehler",
        description: "Anträge konnten nicht geladen werden",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApproval = async (request: AssignedRequest, approved: boolean) => {
    try {
      const table = 
        request.type === "Urlaub" ? "vacation_requests" :
        request.type === "Dienstreise" ? "business_trips" :
        "travel_expenses";

      const { error } = await supabase
        .from(table)
        .update({
          status: approved ? "approved" : "rejected",
          reviewed_by: currentUserId,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", request.id);

      if (error) throw error;

      // Send notification
      await supabase.functions.invoke("send-notification", {
        body: {
          to: request.user_id,
          subject: `${request.type} ${approved ? "genehmigt" : "abgelehnt"}`,
          type: request.type.toLowerCase(),
          status: approved ? "approved" : "rejected",
        },
      });

      toast({
        title: approved ? "Genehmigt" : "Abgelehnt",
        description: `Der Antrag wurde erfolgreich ${approved ? "genehmigt" : "abgelehnt"}`,
      });

      fetchAssignedRequests();
    } catch (error) {
      console.error("Error updating request:", error);
      toast({
        title: "Fehler",
        description: "Antrag konnte nicht aktualisiert werden",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mir zugewiesene Anträge</CardTitle>
        <CardDescription>
          Anträge, die Ihnen zur Genehmigung zugewiesen wurden ({requests.length})
        </CardDescription>
      </CardHeader>
      <CardContent>
        {requests.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>Keine ausstehenden Anträge</p>
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map((request) => (
              <Card key={`${request.type}-${request.id}`}>
                <CardContent className="pt-6">
                  <div className="flex justify-between items-start mb-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{request.type}</Badge>
                        <span className="font-medium">{request.employee_name}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {request.employee_department}
                      </p>
                    </div>
                    <Badge variant="secondary">
                      {format(new Date(request.created_at), "dd.MM.yyyy")}
                    </Badge>
                  </div>

                  <div className="space-y-2 mb-4">
                    {request.start_date && (
                      <p className="text-sm">
                        <span className="font-medium">Zeitraum:</span>{" "}
                        {format(new Date(request.start_date), "dd.MM.yyyy")} -{" "}
                        {format(new Date(request.end_date!), "dd.MM.yyyy")}
                      </p>
                    )}
                    {request.amount && (
                      <p className="text-sm">
                        <span className="font-medium">Betrag:</span> {request.amount.toFixed(2)} €
                      </p>
                    )}
                    {request.reason && (
                      <p className="text-sm">
                        <span className="font-medium">Grund:</span> {request.reason}
                      </p>
                    )}
                    {request.description && (
                      <p className="text-sm">
                        <span className="font-medium">Beschreibung:</span> {request.description}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleApproval(request, true)}
                      className="flex-1"
                    >
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Genehmigen
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleApproval(request, false)}
                      className="flex-1"
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Ablehnen
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}