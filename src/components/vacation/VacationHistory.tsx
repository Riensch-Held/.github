import { useEffect, useState } from "react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Search } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface VacationRequest {
  id: string;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

const statusColors = {
  pending: "default",
  approved: "default",
  rejected: "destructive",
} as const;

const statusLabels = {
  pending: "Beantragt",
  approved: "Genehmigt",
  rejected: "Abgelehnt",
};

const VacationHistory = () => {
  const [requests, setRequests] = useState<VacationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchRequests();

    const channel = supabase
      .channel("vacation_requests_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "vacation_requests",
        },
        () => {
          fetchRequests();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchRequests = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Nicht angemeldet");

      const { data, error } = await supabase
        .from("vacation_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setRequests(data || []);
    } catch (error) {
      console.error("Error fetching vacation requests:", error);
      toast.error("Fehler beim Laden der Urlaubsanträge");
    } finally {
      setLoading(false);
    }
  };

  const deleteRequest = async (id: string) => {
    try {
      const { error } = await supabase
        .from("vacation_requests")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast.success("Urlaubsantrag gelöscht");
      fetchRequests();
    } catch (error) {
      console.error("Error deleting vacation request:", error);
      toast.error("Fehler beim Löschen des Urlaubsantrags");
    }
  };

  if (loading) {
    return <p>Laden...</p>;
  }

  const filteredRequests = requests.filter(request => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    return format(new Date(request.start_date), "dd.MM.yyyy").includes(searchLower) ||
           format(new Date(request.end_date), "dd.MM.yyyy").includes(searchLower) ||
           statusLabels[request.status].toLowerCase().includes(searchLower);
  });

  if (requests.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-muted-foreground">Keine Urlaubsanträge vorhanden</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Suchen nach Datum oder Status..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="rounded-md border">
        <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Zeitraum</TableHead>
            <TableHead>Tage</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Eingereicht am</TableHead>
            <TableHead className="w-[100px]">Aktionen</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredRequests.map((request) => (
            <TableRow key={request.id}>
              <TableCell>
                {format(new Date(request.start_date), "dd.MM.yyyy", { locale: de })} -{" "}
                {format(new Date(request.end_date), "dd.MM.yyyy", { locale: de })}
              </TableCell>
              <TableCell>{request.days_count}</TableCell>
              <TableCell>
                <Badge variant={statusColors[request.status]}>
                  {statusLabels[request.status]}
                </Badge>
              </TableCell>
              <TableCell>
                {format(new Date(request.created_at), "dd.MM.yyyy", { locale: de })}
              </TableCell>
              <TableCell>
                {request.status === "pending" && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Antrag löschen?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Möchten Sie diesen Urlaubsantrag wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteRequest(request.id)}>
                          Löschen
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </div>
  );
};

export default VacationHistory;
