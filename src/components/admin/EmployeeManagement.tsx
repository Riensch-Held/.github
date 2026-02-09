import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface Employee {
  id: string;
  full_name: string;
  department: string;
  personnel_number: string | null;
  auto_approve_vacation: boolean;
  auto_approve_expenses: boolean;
  auto_approve_flextime: boolean;
}

interface EmployeeStats {
  pending_vacation: number;
  pending_expenses: number;
  pending_flextime: number;
}

export default function EmployeeManagement() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [stats, setStats] = useState<EmployeeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (selectedEmployee) {
      fetchEmployeeStats(selectedEmployee.id);
    }
  }, [selectedEmployee]);

  const fetchEmployees = async () => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, department, personnel_number, auto_approve_vacation, auto_approve_expenses, auto_approve_flextime")
        .order("full_name");

      if (error) throw error;
      setEmployees(data || []);
    } catch (error) {
      console.error("Error fetching employees:", error);
      toast({
        title: "Fehler",
        description: "Mitarbeiter konnten nicht geladen werden",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployeeStats = async (userId: string) => {
    try {
      const [vacation, expenses, flextime] = await Promise.all([
        supabase.from("vacation_requests").select("id").eq("user_id", userId).eq("status", "pending"),
        supabase.from("travel_expenses").select("id").eq("user_id", userId).eq("status", "pending"),
        supabase.from("flexitime_records").select("id").eq("user_id", userId).eq("status", "pending"),
      ]);

      setStats({
        pending_vacation: vacation.data?.length || 0,
        pending_expenses: expenses.data?.length || 0,
        pending_flextime: flextime.data?.length || 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const updateAutoApproval = async (field: keyof Employee, value: boolean) => {
    if (!selectedEmployee) return;

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ [field]: value })
        .eq("id", selectedEmployee.id);

      if (error) throw error;

      setSelectedEmployee({ ...selectedEmployee, [field]: value });
      setEmployees(employees.map(emp => 
        emp.id === selectedEmployee.id ? { ...emp, [field]: value } : emp
      ));

      toast({
        title: "Erfolgreich aktualisiert",
        description: "Auto-Genehmigungseinstellung wurde gespeichert",
      });
    } catch (error) {
      console.error("Error updating auto-approval:", error);
      toast({
        title: "Fehler",
        description: "Einstellung konnte nicht gespeichert werden",
        variant: "destructive",
      });
    }
  };

  const filteredEmployees = employees.filter(emp =>
    emp.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.personnel_number?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Employee List */}
      <Card className="md:col-span-1">
        <CardHeader>
          <CardTitle>Mitarbeiter</CardTitle>
          <CardDescription>Wählen Sie einen Mitarbeiter aus</CardDescription>
          <div className="relative mt-2">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Suchen..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8"
            />
          </div>
        </CardHeader>
        <CardContent className="max-h-[600px] overflow-y-auto">
          <div className="space-y-2">
            {filteredEmployees.map((employee) => (
              <Button
                key={employee.id}
                variant={selectedEmployee?.id === employee.id ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setSelectedEmployee(employee)}
              >
                <User className="mr-2 h-4 w-4" />
                <div className="flex flex-col items-start">
                  <span className="font-medium">{employee.full_name}</span>
                  <span className="text-xs text-muted-foreground">
                    {employee.department}
                  </span>
                </div>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Employee Details */}
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Mitarbeiterdetails & Einstellungen</CardTitle>
          <CardDescription>
            Verwalten Sie Auto-Genehmigungseinstellungen für diesen Mitarbeiter
          </CardDescription>
        </CardHeader>
        <CardContent>
          {selectedEmployee ? (
            <div className="space-y-6">
              {/* Employee Info */}
              <div className="space-y-3">
                <div>
                  <Label className="text-sm text-muted-foreground">Name</Label>
                  <p className="text-lg font-medium">{selectedEmployee.full_name}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm text-muted-foreground">Abteilung</Label>
                    <p className="font-medium">{selectedEmployee.department}</p>
                  </div>
                  <div>
                    <Label className="text-sm text-muted-foreground">Personalnummer</Label>
                    <p className="font-medium">{selectedEmployee.personnel_number || "N/A"}</p>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Pending Requests Stats */}
              {stats && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Ausstehende Anträge</Label>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <p className="text-2xl font-bold">{stats.pending_vacation}</p>
                      <p className="text-xs text-muted-foreground">Urlaub</p>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <p className="text-2xl font-bold">{stats.pending_expenses}</p>
                      <p className="text-xs text-muted-foreground">Reisekosten</p>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <p className="text-2xl font-bold">{stats.pending_flextime}</p>
                      <p className="text-xs text-muted-foreground">Gleitzeit</p>
                    </div>
                  </div>
                </div>
              )}

              <Separator />

              {/* Auto-Approval Settings */}
              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium">Automatische Genehmigung</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Aktivieren Sie die automatische Genehmigung für einfache Anträge dieses Mitarbeiters
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="space-y-0.5">
                      <Label htmlFor="auto-vacation">Urlaubsanträge</Label>
                      <p className="text-sm text-muted-foreground">
                        Urlaubsanträge automatisch genehmigen
                      </p>
                    </div>
                    <Switch
                      id="auto-vacation"
                      checked={selectedEmployee.auto_approve_vacation}
                      onCheckedChange={(checked) => updateAutoApproval("auto_approve_vacation", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="space-y-0.5">
                      <Label htmlFor="auto-expenses">Reisekosten</Label>
                      <p className="text-sm text-muted-foreground">
                        Reisekostenerstattungen automatisch genehmigen
                      </p>
                    </div>
                    <Switch
                      id="auto-expenses"
                      checked={selectedEmployee.auto_approve_expenses}
                      onCheckedChange={(checked) => updateAutoApproval("auto_approve_expenses", checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="space-y-0.5">
                      <Label htmlFor="auto-flextime">Gleitzeit</Label>
                      <p className="text-sm text-muted-foreground">
                        Gleitzeiteinträge automatisch genehmigen
                      </p>
                    </div>
                    <Switch
                      id="auto-flextime"
                      checked={selectedEmployee.auto_approve_flextime}
                      onCheckedChange={(checked) => updateAutoApproval("auto_approve_flextime", checked)}
                    />
                  </div>
                </div>

                {(selectedEmployee.auto_approve_vacation || 
                  selectedEmployee.auto_approve_expenses || 
                  selectedEmployee.auto_approve_flextime) && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg">
                    <p className="text-sm text-amber-800 dark:text-amber-200">
                      ⚠️ Bei aktivierter Auto-Genehmigung werden neue Anträge automatisch genehmigt
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Wählen Sie einen Mitarbeiter aus der Liste aus</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}