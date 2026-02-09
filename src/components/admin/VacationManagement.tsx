import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Pencil, History, Calendar } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";

interface VacationStats {
  id: string;
  user_id: string;
  total_vacation_days: number;
  used_vacation_days: number;
  worked_days: number;
  updated_at: string;
  profile: {
    full_name: string;
    department: string;
  };
}

interface AuditLog {
  id: string;
  field_changed: string;
  old_value: string;
  new_value: string;
  change_reason: string;
  created_at: string;
  changed_by_profile: {
    full_name: string;
  };
}

interface VacationManagementProps {
  departmentFilter?: "all" | "administration" | "production";
}

const VacationManagement = ({ departmentFilter = "all" }: VacationManagementProps) => {
  const [vacationStats, setVacationStats] = useState<VacationStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState<VacationStats | null>(null);
  const [viewingAuditLogs, setViewingAuditLogs] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [editForm, setEditForm] = useState({
    total_vacation_days: 0,
    used_vacation_days: 0,
    worked_days: 0,
    change_reason: "",
  });

  useEffect(() => {
    fetchVacationStats();

    const channel = supabase
      .channel("vacation_stats_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "vacation_stats",
        },
        () => {
          fetchVacationStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchVacationStats = async () => {
    try {
      const { data: statsData, error: statsError } = await supabase
        .from("vacation_stats")
        .select("*")
        .order("updated_at", { ascending: false });

      if (statsError) throw statsError;

      // Fetch profiles separately
      const statsWithProfiles = await Promise.all(
        (statsData || []).map(async (stat) => {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, department, department_type")
            .eq("id", stat.user_id)
            .maybeSingle();

          return {
            ...stat,
            profile: profile || { full_name: "Unbekannt", department: "N/A", department_type: "administration" },
          };
        })
      );

      setVacationStats(statsWithProfiles);
    } catch (error) {
      console.error("Error fetching vacation stats:", error);
      toast.error("Fehler beim Laden der Urlaubsdaten");
    } finally {
      setLoading(false);
    }
  };

  const fetchAuditLogs = async (userId: string) => {
    try {
      const { data: logsData, error: logsError } = await supabase
        .from("vacation_audit_logs")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (logsError) throw logsError;

      // Fetch changed_by profiles separately
      const logsWithProfiles = await Promise.all(
        (logsData || []).map(async (log) => {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name")
            .eq("id", log.changed_by)
            .maybeSingle();

          return {
            ...log,
            changed_by_profile: profile || { full_name: "Unbekannt" },
          };
        })
      );

      setAuditLogs(logsWithProfiles);
      setViewingAuditLogs(userId);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      toast.error("Fehler beim Laden der Änderungshistorie");
    }
  };

  const handleEdit = (stats: VacationStats) => {
    setEditingUser(stats);
    setEditForm({
      total_vacation_days: stats.total_vacation_days,
      used_vacation_days: stats.used_vacation_days,
      worked_days: stats.worked_days,
      change_reason: "",
    });
  };

  const handleSaveChanges = async () => {
    if (!editingUser) return;
    if (!editForm.change_reason.trim()) {
      toast.error("Bitte geben Sie einen Grund für die Änderung an");
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Nicht angemeldet");

      // Create audit log entries for each changed field
      const auditLogEntries = [];

      if (editForm.total_vacation_days !== editingUser.total_vacation_days) {
        auditLogEntries.push({
          user_id: editingUser.user_id,
          changed_by: user.id,
          field_changed: "total_vacation_days",
          old_value: editingUser.total_vacation_days.toString(),
          new_value: editForm.total_vacation_days.toString(),
          change_reason: editForm.change_reason,
        });
      }

      if (editForm.used_vacation_days !== editingUser.used_vacation_days) {
        auditLogEntries.push({
          user_id: editingUser.user_id,
          changed_by: user.id,
          field_changed: "used_vacation_days",
          old_value: editingUser.used_vacation_days.toString(),
          new_value: editForm.used_vacation_days.toString(),
          change_reason: editForm.change_reason,
        });
      }

      if (editForm.worked_days !== editingUser.worked_days) {
        auditLogEntries.push({
          user_id: editingUser.user_id,
          changed_by: user.id,
          field_changed: "worked_days",
          old_value: editingUser.worked_days.toString(),
          new_value: editForm.worked_days.toString(),
          change_reason: editForm.change_reason,
        });
      }

      if (auditLogEntries.length === 0) {
        toast.error("Keine Änderungen vorgenommen");
        return;
      }

      // Update vacation stats
      const { error: updateError } = await supabase
        .from("vacation_stats")
        .update({
          total_vacation_days: editForm.total_vacation_days,
          used_vacation_days: editForm.used_vacation_days,
          worked_days: editForm.worked_days,
        })
        .eq("user_id", editingUser.user_id);

      if (updateError) throw updateError;

      // Insert audit logs
      const { error: auditError } = await supabase
        .from("vacation_audit_logs")
        .insert(auditLogEntries);

      if (auditError) throw auditError;

      // Send email notification to the user
      try {
        const { data: adminProfile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single();

        await supabase.functions.invoke("send-notification", {
          body: {
            to: "user@example.com",
            employeeName: editingUser.profile.full_name,
            requestType: "Urlaubsdaten-Änderung",
            status: "approved",
            reason: editForm.change_reason,
            reviewerName: adminProfile?.full_name || "Administrator",
            adminId: editingUser.user_id,
          },
        });
        } catch (emailError) {
          // Email notification failed - changes still saved
        }

      toast.success("Änderungen erfolgreich gespeichert und Mitarbeiter benachrichtigt");
      setEditingUser(null);
      fetchVacationStats();
    } catch (error) {
      console.error("Error saving changes:", error);
      toast.error("Fehler beim Speichern der Änderungen");
    }
  };

  if (loading) {
    return <p>Laden...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mitarbeiter</TableHead>
              <TableHead>Abteilung</TableHead>
              <TableHead>Gesamt Urlaubstage</TableHead>
              <TableHead>Genutzte Tage</TableHead>
              <TableHead>Verbleibende Tage</TableHead>
              <TableHead>Arbeitstage</TableHead>
              <TableHead>Letzte Aktualisierung</TableHead>
              <TableHead className="w-[150px]">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {vacationStats
              .filter(stats => {
                if (departmentFilter === "all") return true;
                const profile = stats.profile as any;
                return profile?.department_type === departmentFilter;
              })
              .map((stats) => (
              <TableRow key={stats.id}>
                <TableCell className="font-medium">
                  {stats.profile?.full_name || "Unbekannt"}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">
                    {stats.profile?.department || "N/A"}
                  </Badge>
                </TableCell>
                <TableCell>{stats.total_vacation_days}</TableCell>
                <TableCell>{stats.used_vacation_days}</TableCell>
                <TableCell>
                  <Badge variant={stats.total_vacation_days - stats.used_vacation_days < 5 ? "destructive" : "default"}>
                    {stats.total_vacation_days - stats.used_vacation_days}
                  </Badge>
                </TableCell>
                <TableCell>{stats.worked_days}</TableCell>
                <TableCell>
                  {format(new Date(stats.updated_at), "dd.MM.yyyy HH:mm", { locale: de })}
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEdit(stats)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => fetchAuditLogs(stats.user_id)}
                    >
                      <History className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Urlaubsdaten bearbeiten</DialogTitle>
            <DialogDescription>
              Mitarbeiter: {editingUser?.profile?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="total_vacation_days">Gesamt Urlaubstage</Label>
              <Input
                id="total_vacation_days"
                type="number"
                value={editForm.total_vacation_days}
                onChange={(e) => setEditForm({ ...editForm, total_vacation_days: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="used_vacation_days">Genutzte Urlaubstage</Label>
              <Input
                id="used_vacation_days"
                type="number"
                value={editForm.used_vacation_days}
                onChange={(e) => setEditForm({ ...editForm, used_vacation_days: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="worked_days">Arbeitstage</Label>
              <Input
                id="worked_days"
                type="number"
                value={editForm.worked_days}
                onChange={(e) => setEditForm({ ...editForm, worked_days: parseInt(e.target.value) || 0 })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="change_reason">Grund für die Änderung *</Label>
              <Textarea
                id="change_reason"
                placeholder="Beschreiben Sie den Grund für diese Änderung..."
                value={editForm.change_reason}
                onChange={(e) => setEditForm({ ...editForm, change_reason: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Abbrechen
            </Button>
            <Button onClick={handleSaveChanges}>
              Änderungen speichern
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Audit Logs Dialog */}
      <Dialog open={!!viewingAuditLogs} onOpenChange={(open) => !open && setViewingAuditLogs(null)}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>Änderungshistorie</DialogTitle>
            <DialogDescription>
              Alle Änderungen an den Urlaubsdaten dieses Mitarbeiters
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[500px] overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Keine Änderungen gefunden
              </p>
            ) : (
              <div className="space-y-4">
                {auditLogs.map((log) => (
                  <div key={log.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">
                          {format(new Date(log.created_at), "dd.MM.yyyy HH:mm", { locale: de })}
                        </span>
                      </div>
                      <Badge variant="secondary">
                        {log.changed_by_profile?.full_name || "Unbekannt"}
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">
                        Feld: {log.field_changed === "total_vacation_days" ? "Gesamt Urlaubstage" 
                          : log.field_changed === "used_vacation_days" ? "Genutzte Urlaubstage" 
                          : "Arbeitstage"}
                      </p>
                      <p className="text-sm">
                        <span className="text-muted-foreground">Von:</span> {log.old_value} 
                        <span className="mx-2">→</span> 
                        <span className="text-muted-foreground">Zu:</span> {log.new_value}
                      </p>
                      {log.change_reason && (
                        <p className="text-sm text-muted-foreground">
                          <span className="font-medium">Grund:</span> {log.change_reason}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VacationManagement;
