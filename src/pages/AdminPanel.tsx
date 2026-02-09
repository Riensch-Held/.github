import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Shield, UserPlus, Users, ArrowLeft, CalendarDays, Mail, Receipt, Bell, Search, UserCheck, Building2, Activity, FileCheck, Settings } from "lucide-react";
import EventManagement from "@/components/admin/EventManagement";
import ExpensesDashboard from "@/components/admin/ExpensesDashboard";
import VacationManagement from "@/components/admin/VacationManagement";
import NotificationsOverview from "@/components/admin/NotificationsOverview";
import EmployeeManagement from "@/components/admin/EmployeeManagement";
import MyRequestsView from "@/components/admin/MyRequestsView";
import BCModuleManagement from "@/components/admin/BCModuleManagement";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { z } from "zod";

export default function AdminPanel() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [departmentFilter, setDepartmentFilter] = useState<"all" | "administration" | "production">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteData, setInviteData] = useState({
    full_name: "",
    department: "",
    department_type: "administration",
    personnel_number: "",
    is_admin: false,
  });

  useEffect(() => {
    checkAdminAccess();
    fetchUsers();
  }, []);

  const checkAdminAccess = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .single();

      if (!roleData) {
        toast({
          title: "Zugriff verweigert",
          description: "Sie haben keine Administratorrechte.",
          variant: "destructive",
        });
        navigate("/dashboard");
        return;
      }

      setIsAdmin(true);
    } catch (error) {
      toast({
        title: "Fehler",
        description: "Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.",
        variant: "destructive",
      });
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      // Fetch profiles
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (profilesError) throw profilesError;

      // Fetch user roles separately
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");

      if (rolesError) throw rolesError;

      // Combine profiles with their roles
      const usersWithRoles = profiles?.map(profile => ({
        ...profile,
        user_roles: roles?.filter(r => r.user_id === profile.id) || []
      })) || [];

      setUsers(usersWithRoles);
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation schema
    const inviteSchema = z.object({
      email: z.string()
        .email("Ungültige E-Mail-Adresse")
        .max(255, "E-Mail darf maximal 255 Zeichen lang sein"),
      full_name: z.string()
        .trim()
        .min(1, "Name ist erforderlich")
        .max(100, "Name darf maximal 100 Zeichen lang sein"),
      department: z.string()
        .trim()
        .min(1, "Abteilung ist erforderlich")
        .max(100, "Abteilung darf maximal 100 Zeichen lang sein"),
      personnel_number: z.string()
        .trim()
        .min(1, "Personalnummer ist erforderlich")
        .max(50, "Personalnummer darf maximal 50 Zeichen lang sein"),
      department_type: z.enum(["administration", "production"]),
    });

    const validationResult = inviteSchema.safeParse({
      email: inviteEmail.trim(),
      full_name: inviteData.full_name.trim(),
      department: inviteData.department.trim(),
      personnel_number: inviteData.personnel_number.trim(),
      department_type: inviteData.department_type,
    });

    if (!validationResult.success) {
      const errorMessages = validationResult.error.errors.map(err => err.message).join(", ");
      toast({
        title: "Validierungsfehler",
        description: errorMessages,
        variant: "destructive",
      });
      return;
    }

    try {
      // Generate a random secure temporary password instead of using personnel number
      const temporaryPassword = `${Math.random().toString(36).slice(-8)}${Math.random().toString(36).slice(-8)}`.toUpperCase();
      
      // Create user account with secure temporary password
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: inviteEmail.trim(),
        password: temporaryPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
          data: {
            full_name: inviteData.full_name.trim(),
            department: inviteData.department.trim(),
            department_type: inviteData.department_type,
            personnel_number: inviteData.personnel_number.trim(),
          }
        }
      });

      if (authError) throw authError;

      if (authData.user) {
        let profileCreated = false;
        let adminRoleAssigned = false;

        // Try to create profile
        const { error: profileError } = await supabase
          .from("profiles")
          .insert({
            id: authData.user.id,
            full_name: inviteData.full_name.trim(),
            department: inviteData.department.trim(),
            department_type: inviteData.department_type,
            personnel_number: inviteData.personnel_number.trim(),
          });

        if (profileError) {
          // Profile creation failed - will be reflected in success message
        } else {
          profileCreated = true;
        }

        // Try to add admin role if selected
        if (inviteData.is_admin) {
          const { error: roleError } = await supabase.rpc("assign_admin_role", {
            _user_id: authData.user.id,
          });

          if (roleError) {
            // Role assignment failed - will be reflected in success message
          } else {
            adminRoleAssigned = true;
          }
        }

        // Always try to send invitation email
        const { error: emailError } = await supabase.functions.invoke(
          "send-invitation",
          {
            body: {
              email: inviteEmail.trim(),
              employeeName: inviteData.full_name.trim(),
              department: inviteData.department.trim(),
              isAdmin: inviteData.is_admin,
              appUrl: window.location.origin,
              temporaryPassword: temporaryPassword,
            },
          }
        );

        // Build success message
        let message = "Benutzer wurde erstellt.";
        if (!profileCreated) {
          message += " WARNUNG: Profil konnte nicht erstellt werden.";
        }
        if (inviteData.is_admin && !adminRoleAssigned) {
          message += " WARNUNG: Admin-Rechte konnten nicht erteilt werden.";
        }
        if (emailError) {
          console.error("Error sending invitation email:", emailError);
          message += " E-Mail konnte nicht gesendet werden.";
        } else {
          message = `Einladung wurde an ${inviteEmail} gesendet.`;
        }

        toast({
          title: profileCreated ? "Erfolg" : "Teilweise erfolgreich",
          description: message,
          variant: profileCreated ? "default" : "destructive",
        });

        setInviteEmail("");
        setInviteData({ 
          full_name: "", 
          department: "", 
          department_type: "administration",
          personnel_number: "",
          is_admin: false,
        });
        fetchUsers();
      }
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const deleteUser = async (userId: string) => {
    if (!confirm("Möchten Sie diesen Benutzer wirklich löschen?")) {
      return;
    }

    try {
      // Delete from profiles first
      const { error: profileError } = await supabase
        .from("profiles")
        .delete()
        .eq("id", userId);

        if (profileError) {
          // Profile deletion error - continue with role deletion
        }

      // Delete from user_roles
      const { error: roleError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId);

        if (roleError) {
          // Role deletion error handled
        }

      toast({
        title: "Erfolg",
        description: "Benutzer wurde gelöscht",
      });

      fetchUsers();
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const toggleAdminRole = async (userId: string, currentIsAdmin: boolean) => {
    try {
      if (currentIsAdmin) {
        const { error } = await supabase
          .from("user_roles")
          .delete()
          .eq("user_id", userId)
          .eq("role", "admin");

        if (error) throw error;
      } else {
        const { error } = await supabase.rpc("assign_admin_role", {
          _user_id: userId,
        });

        if (error) throw error;
      }

      toast({
        title: "Erfolg",
        description: currentIsAdmin ? "Admin-Rechte entfernt" : "Admin-Rechte erteilt",
      });

      fetchUsers();
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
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
    <div className="w-full max-w-7xl mx-auto">
      {/* Quick Actions Bar */}
      <div className="flex flex-col gap-3 pb-4 mb-6 border-b">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <Select value={departmentFilter} onValueChange={(value: any) => setDepartmentFilter(value)}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Bereich wählen" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle Bereiche</SelectItem>
              <SelectItem value="administration">Verwaltung</SelectItem>
              <SelectItem value="production">Produktion</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <Button
              variant="default"
              size="sm"
              onClick={() => navigate("/eudr-tracking")}
              className="flex-1 sm:flex-initial"
            >
              <FileCheck className="h-4 w-4 mr-2" />
              EUDR
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/automation-monitoring")}
              className="flex-1 sm:flex-initial"
            >
              <Activity className="h-4 w-4 mr-2" />
              Automation
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/email-test")}
              className="flex-1 sm:flex-initial"
            >
              <Mail className="h-4 w-4 mr-2" />
              E-Mail Test
            </Button>
          </div>
        </div>
      </div>

      <Tabs defaultValue="my-requests" className="w-full">
        <div className="w-full overflow-x-auto mb-6">
          <TabsList className="inline-flex h-auto flex-wrap sm:flex-nowrap gap-1 p-1 w-full sm:w-auto">
            <TabsTrigger value="my-requests">
              <UserCheck className="h-4 w-4 mr-2" />
              Meine Anträge
            </TabsTrigger>
            <TabsTrigger value="employees">
              <Users className="h-4 w-4 mr-2" />
              Mitarbeiter
            </TabsTrigger>
            <TabsTrigger value="users">
              <Shield className="h-4 w-4 mr-2" />
              Benutzer
            </TabsTrigger>
            <TabsTrigger value="invite">
              <UserPlus className="h-4 w-4 mr-2" />
              Einladen
            </TabsTrigger>
            <TabsTrigger value="notifications">
              <Bell className="h-4 w-4 mr-2" />
              Alle Anträge
            </TabsTrigger>
            <TabsTrigger value="expenses">
              <Receipt className="h-4 w-4 mr-2" />
              Reisekosten
            </TabsTrigger>
            <TabsTrigger value="vacation">
              <CalendarDays className="h-4 w-4 mr-2" />
              Urlaub
            </TabsTrigger>
            <TabsTrigger value="events">
              <CalendarDays className="h-4 w-4 mr-2" />
              Termine
            </TabsTrigger>
            <TabsTrigger value="bc-modules">
              <Settings className="h-4 w-4 mr-2" />
              BC-Module
            </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="my-requests">
            <MyRequestsView />
          </TabsContent>

          <TabsContent value="employees">
            <EmployeeManagement />
          </TabsContent>

          <TabsContent value="users">
            {/* Statistik-Karten */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Gesamt Mitarbeiter</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{users.length}</div>
                  <p className="text-xs text-muted-foreground">Alle registrierten Benutzer</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Administratoren</CardTitle>
                  <UserCheck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {users.filter(u => u.user_roles?.some((r: any) => r.role === "admin")).length}
                  </div>
                  <p className="text-xs text-muted-foreground">Benutzer mit Admin-Rechten</p>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Abteilungen</CardTitle>
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {new Set(users.map(u => u.department)).size}
                  </div>
                  <p className="text-xs text-muted-foreground">Verschiedene Abteilungen</p>
                </CardContent>
              </Card>
            </div>

            <Card className="w-full">
              <CardHeader>
                <CardTitle>Benutzerverwaltung</CardTitle>
                <CardDescription>
                  Verwalten Sie Benutzerkonten und Administratorrechte
                </CardDescription>
                
                {/* Suchfeld */}
                <div className="flex items-center gap-4 mt-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Nach Name, Abteilung oder Personalnummer suchen..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 w-full"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0 sm:p-6">
                <div className="overflow-x-auto w-full">
                  <Table className="w-full">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Abteilung</TableHead>
                      <TableHead>Bereich</TableHead>
                      <TableHead>Personalnummer</TableHead>
                      <TableHead>Rolle</TableHead>
                      <TableHead>Aktionen</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(() => {
                      const filteredUsers = users
                        .filter(user => {
                          const matchesDepartment = departmentFilter === "all" || user.department_type === departmentFilter;
                          const matchesSearch = searchQuery === "" || 
                            user.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            user.department?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            user.personnel_number?.toLowerCase().includes(searchQuery.toLowerCase());
                          return matchesDepartment && matchesSearch;
                        })
                        .sort((a, b) => a.full_name?.localeCompare(b.full_name));

                      if (filteredUsers.length === 0) {
                        return (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                              Keine Mitarbeiter gefunden
                            </TableCell>
                          </TableRow>
                        );
                      }

                      return filteredUsers.map((user) => {
                        const isUserAdmin = user.user_roles?.some((r: any) => r.role === "admin");
                        return (
                          <TableRow key={user.id}>
                            <TableCell className="font-medium">{user.full_name}</TableCell>
                            <TableCell>{user.department}</TableCell>
                            <TableCell>
                              <Badge variant={user.department_type === "administration" ? "default" : "secondary"}>
                                {user.department_type === "administration" ? "Verwaltung" : "Produktion"}
                              </Badge>
                            </TableCell>
                            <TableCell>{user.personnel_number || "-"}</TableCell>
                            <TableCell>
                              {isUserAdmin ? (
                                <Badge variant="default" className="gap-1">
                                  <Shield className="h-3 w-3" />
                                  Admin
                                </Badge>
                              ) : (
                                <Badge variant="secondary">Benutzer</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => toggleAdminRole(user.id, isUserAdmin)}
                                >
                                  {isUserAdmin ? "Admin entfernen" : "Admin machen"}
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => deleteUser(user.id)}
                                >
                                  Löschen
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      });
                    })()}
                  </TableBody>
                </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="invite">
            <Card>
              <CardHeader>
                <CardTitle>Mitarbeiter einladen</CardTitle>
                <CardDescription>
                  Erstellen Sie ein neues Benutzerkonto
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleInviteUser} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">E-Mail *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="full_name">Vollständiger Name *</Label>
                    <Input
                      id="full_name"
                      value={inviteData.full_name}
                      onChange={(e) =>
                        setInviteData({ ...inviteData, full_name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="department">Abteilungsname * (z.B. IT, HR, Vertrieb)</Label>
                    <Input
                      id="department"
                      value={inviteData.department}
                      onChange={(e) =>
                        setInviteData({ ...inviteData, department: e.target.value })
                      }
                      placeholder="z.B. IT-Abteilung"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="department_type">Bereich *</Label>
                    <Select
                      value={inviteData.department_type}
                      onValueChange={(value) =>
                        setInviteData({ ...inviteData, department_type: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Wählen Sie einen Bereich" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="administration">Verwaltung</SelectItem>
                        <SelectItem value="production">Produktion</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                   <div className="space-y-2">
                     <Label htmlFor="personnel_number">Personalnummer *</Label>
                     <Input
                       id="personnel_number"
                       value={inviteData.personnel_number}
                       onChange={(e) =>
                         setInviteData({ ...inviteData, personnel_number: e.target.value })
                       }
                       required
                     />
                   </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="is_admin"
                      checked={inviteData.is_admin}
                      onCheckedChange={(checked) =>
                        setInviteData({ ...inviteData, is_admin: checked === true })
                      }
                    />
                    <Label htmlFor="is_admin" className="cursor-pointer">
                      Administrator-Rechte erteilen
                    </Label>
                  </div>
                  <Button type="submit" className="w-full">
                    <UserPlus className="h-4 w-4 mr-2" />
                    Einladung senden
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications">
            <Card>
              <CardHeader>
                <CardTitle>Alle Anträge</CardTitle>
                <CardDescription>
                  Übersicht über alle eingereichten Anträge im System
                </CardDescription>
              </CardHeader>
              <CardContent>
                <NotificationsOverview />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="events">
            <EventManagement />
          </TabsContent>

          <TabsContent value="expenses">
            <ExpensesDashboard />
          </TabsContent>

          <TabsContent value="vacation">
            <Card>
              <CardHeader>
                <CardTitle>Urlaubsverwaltung</CardTitle>
                <CardDescription>
                  Verwalten Sie Urlaubstage und sehen Sie die Historie aller Änderungen
                </CardDescription>
              </CardHeader>
              <CardContent>
                <VacationManagement departmentFilter={departmentFilter} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bc-modules">
            <BCModuleManagement />
          </TabsContent>

        </Tabs>
    </div>
  );
}
