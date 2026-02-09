import { useEffect, useState } from "react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, X, ArrowUpDown, Search } from "lucide-react";

interface VacationRequest {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  assigned_to: string | null;
  profiles: {
    full_name: string;
    department: string;
    department_type?: string;
  } | null;
  assignedAdmin?: {
    full_name: string;
  } | null;
}

interface AdminApprovalProps {
  departmentFilter?: "all" | "administration" | "production";
}

const AdminApproval = ({ departmentFilter = "all" }: AdminApprovalProps) => {
  const [requests, setRequests] = useState<VacationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchPendingRequests();

    const channel = supabase
      .channel("admin_vacation_requests_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "vacation_requests",
        },
        () => {
          fetchPendingRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchPendingRequests = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Check if user is admin
      const { data: isAdmin } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();

      // Fetch pending vacation requests (admins see all, others see assigned to them)
      let requestsData;
      
      const { data, error: requestsError } = await supabase
        .from("vacation_requests")
        .select("*, assigned_to")
        .eq("status", "pending")
        .order("created_at", { ascending: true });

      if (requestsError) throw requestsError;
      
      // Filter out current user's own requests and filter based on admin status
      const filteredData = data?.filter(req => req.user_id !== user.id) || [];
      
      if (isAdmin) {
        // Admins see all pending requests except their own
        requestsData = filteredData;
      } else {
        // Regular users only see requests assigned to them (excluding their own)
        requestsData = filteredData.filter(req => req.assigned_to === user.id);
      }

      // Fetch profile data for each request (employee and assigned admin)
      const requestsWithProfiles = await Promise.all(
        (requestsData || []).map(async (request) => {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, department, department_type")
            .eq("id", request.user_id)
            .maybeSingle();

          let assignedAdmin = null;
          if (request.assigned_to) {
            const { data: adminProfile } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", request.assigned_to)
              .maybeSingle();
            assignedAdmin = adminProfile;
          }

          return {
            ...request,
            profiles: profile,
            assignedAdmin,
          };
        })
      );

      setRequests(requestsWithProfiles);
    } catch (error) {
      toast.error("Fehler beim Laden der ausstehenden Anträge");
    } finally {
      setLoading(false);
    }
  };

  const handleApproval = async (id: string, status: "approved" | "rejected") => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Nicht angemeldet");

      // Get the request details before updating
      const request = requests.find(r => r.id === id);
      if (!request) throw new Error("Request not found");

      const { error } = await supabase
        .from("vacation_requests")
        .update({
          status,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) throw error;

      // Trigger n8n workflow for vacation approval
      supabase.functions
        .invoke('trigger-n8n-workflow', {
          body: {
            workflowName: 'vacation-approval',
            payload: {
              requestId: id,
              employeeName: request.profiles?.full_name || 'Unknown',
              department: request.profiles?.department || 'Unknown',
              status,
              startDate: request.start_date,
              endDate: request.end_date,
              daysCount: request.days_count,
              reason: request.reason,
              reviewedBy: user.email,
              timestamp: new Date().toISOString(),
            },
          },
        })
        .catch((err) => console.error('Failed to trigger n8n workflow:', err));

      // Send email notifications to both employee and admin
      try {
        // Get reviewer profile
        const { data: reviewerProfile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single();

        const emailData = {
          employeeName: request.profiles?.full_name || "Mitarbeiter",
          requestType: "Urlaubsantrag",
          status,
          startDate: format(new Date(request.start_date), "dd.MM.yyyy"),
          endDate: format(new Date(request.end_date), "dd.MM.yyyy"),
          reason: request.reason || "",
          reviewerName: reviewerProfile?.full_name || "Administrator",
        };

        // Send notification to employee
        const { error: employeeEmailError } = await supabase.functions.invoke("send-notification", {
          body: {
            to: request.user_id, // Will be resolved to email in edge function
            recipientType: "employee",
            ...emailData,
          },
        });

        if (employeeEmailError) {
          // Email notification error - operation continues
        }

        // Send notification to admin
        const { error: adminEmailError } = await supabase.functions.invoke("send-notification", {
          body: {
            to: user.id, // Current admin's ID, will be resolved to email in edge function
            recipientType: "admin",
            ...emailData,
          },
        });

        if (adminEmailError) {
          // Email notification error - operation continues
        }
      } catch (emailError) {
        // Don't fail the approval if email fails
      }

      toast.success(
        status === "approved"
          ? "Urlaubsantrag genehmigt"
          : "Urlaubsantrag abgelehnt"
      );
      
      fetchPendingRequests();
    } catch (error) {
      toast.error("Fehler beim Aktualisieren des Urlaubsantrags");
    }
  };

  if (loading) {
    return <p>Laden...</p>;
  }

  const filteredAndSortedRequests = requests
    .filter(request => {
      if (departmentFilter !== "all" && request.profiles?.department_type !== departmentFilter) {
        return false;
      }
      if (!searchTerm) return true;
      const searchLower = searchTerm.toLowerCase();
      return (
        request.profiles?.full_name?.toLowerCase().includes(searchLower) ||
        request.profiles?.department?.toLowerCase().includes(searchLower) ||
        request.assignedAdmin?.full_name?.toLowerCase().includes(searchLower)
      );
    })
    .sort((a, b) => {
      const nameA = a.assignedAdmin?.full_name || "";
      const nameB = b.assignedAdmin?.full_name || "";
      return sortOrder === "asc" 
        ? nameA.localeCompare(nameB)
        : nameB.localeCompare(nameA);
    });

  if (requests.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Keine ausstehenden Urlaubsanträge</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Suchen nach Mitarbeiter, Abteilung oder zugewiesen an..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border">
        <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Mitarbeiter</TableHead>
            <TableHead>Abteilung</TableHead>
            <TableHead>Zeitraum</TableHead>
            <TableHead>Tage</TableHead>
            <TableHead>Begründung</TableHead>
            <TableHead 
              className="cursor-pointer hover:bg-accent"
              onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
            >
              <div className="flex items-center gap-2">
                Zugewiesen an
                <ArrowUpDown className="h-4 w-4" />
              </div>
            </TableHead>
            <TableHead>Eingereicht am</TableHead>
            <TableHead className="w-[150px]">Aktionen</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredAndSortedRequests.map((request) => (
            <TableRow key={request.id}>
              <TableCell className="font-medium">
                {request.profiles?.full_name || "Unbekannt"}
              </TableCell>
              <TableCell>
                <Badge variant="outline">
                  {request.profiles?.department || "N/A"}
                </Badge>
              </TableCell>
              <TableCell>
                {format(new Date(request.start_date), "dd.MM.yyyy", { locale: de })} -{" "}
                {format(new Date(request.end_date), "dd.MM.yyyy", { locale: de })}
              </TableCell>
              <TableCell>{request.days_count}</TableCell>
              <TableCell className="max-w-xs truncate">
                {request.reason || "-"}
              </TableCell>
              <TableCell>
                <Badge variant="secondary">
                  {request.assignedAdmin?.full_name || "N/A"}
                </Badge>
              </TableCell>
              <TableCell>
                {format(new Date(request.created_at), "dd.MM.yyyy", { locale: de })}
              </TableCell>
              <TableCell>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => handleApproval(request.id, "approved")}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleApproval(request.id, "rejected")}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </div>
  );
};

export default AdminApproval;
