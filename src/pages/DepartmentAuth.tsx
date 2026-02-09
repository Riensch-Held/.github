import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Factory, Building2 } from "lucide-react";
import SimpleLogoDisplay from "@/components/SimpleLogoDisplay";

export default function DepartmentAuth() {
  const { department } = useParams<{ department: "production" | "administration" | "admin" | "eudr" | "automation" }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [personnelNumber, setPersonnelNumber] = useState("");

  const departmentConfig = {
    production: {
      title: "Produktion",
      icon: Factory,
      color: "primary",
      requiresAdmin: false,
    },
    administration: {
      title: "Verwaltung",
      icon: Building2,
      color: "secondary",
      requiresAdmin: false,
    },
    admin: {
      title: "Administrator",
      icon: Building2,
      color: "primary",
      requiresAdmin: true,
    },
    eudr: {
      title: "EUDR Tracking",
      icon: Building2,
      color: "accent",
      requiresAdmin: true,
    },
    automation: {
      title: "Automation Monitor",
      icon: Building2,
      color: "accent",
      requiresAdmin: true,
    },
  };

  const config = departmentConfig[department || "production"];

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (authError) throw authError;

        // For admin sections, check admin role
        if (config.requiresAdmin) {
          const { data: roleData } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", authData.user.id)
            .eq("role", "admin")
            .single();

          if (!roleData) {
            await supabase.auth.signOut();
            throw new Error("Sie haben keine Administratorrechte");
          }

          toast({
            title: "Erfolg",
            description: "Sie wurden erfolgreich angemeldet",
          });

          // Redirect based on section
          if (department === "admin") {
            navigate("/admin");
          } else if (department === "eudr") {
            navigate("/eudr-tracking");
          } else if (department === "automation") {
            navigate("/automation-monitoring");
          }
        } else {
          // Verify department for regular users
          const { data: profile } = await supabase
            .from("profiles")
            .select("department_type")
            .eq("id", authData.user.id)
            .single();

          if (profile?.department_type !== department) {
            await supabase.auth.signOut();
            throw new Error("Sie haben keine Berechtigung für diese Abteilung");
          }

          toast({
            title: "Erfolg",
            description: "Sie wurden erfolgreich angemeldet",
          });

          // Redirect department workers to vacation management
          navigate("/vacation-requests");
        }
      } else {
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email,
          password,
        });

        if (authError) throw authError;

        if (authData.user) {
          const { error: profileError } = await supabase.from("profiles").insert({
            id: authData.user.id,
            full_name: fullName,
            department: department === "production" ? "Produktion" : "Verwaltung",
            department_type: department,
            personnel_number: personnelNumber || null,
          });

          if (profileError) throw profileError;

          // Create vacation stats
          const { error: statsError } = await supabase.from("vacation_stats").insert({
            user_id: authData.user.id,
          });

          if (statsError) throw statsError;

          toast({
            title: "Erfolg",
            description: "Ihr Konto wurde erstellt",
          });

          // Redirect department workers to vacation management
          navigate("/vacation-requests");
        }
      }
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const Icon = config.icon;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-secondary/10">
      <div className="container mx-auto px-4 py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/")}
          className="mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Zurück zur Abteilungsauswahl
        </Button>

        <div className="flex flex-col items-center justify-center space-y-8">
          <SimpleLogoDisplay />

          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Icon className="h-8 w-8 text-primary" />
              </div>
              <CardTitle className="text-2xl">
                {isLogin ? "Anmelden" : "Registrieren"} - {config.title}
              </CardTitle>
              <CardDescription>
                {config.requiresAdmin 
                  ? "Nur für Administratoren" 
                  : (isLogin
                      ? "Melden Sie sich mit Ihren Zugangsdaten an"
                      : "Erstellen Sie ein neues Konto")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAuth} className="space-y-4">
                {!isLogin && !config.requiresAdmin && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="fullName">Vollständiger Name *</Label>
                      <Input
                        id="fullName"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="personnelNumber">Personalnummer</Label>
                      <Input
                        id="personnelNumber"
                        value={personnelNumber}
                        onChange={(e) => setPersonnelNumber(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">E-Mail *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Passwort *</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Wird verarbeitet..." : isLogin ? "Anmelden" : "Registrieren"}
              </Button>
              
              {isLogin && (
                <div className="text-center">
                  <Link
                    to="/password-reset"
                    className="text-sm text-primary hover:underline"
                  >
                    Passwort vergessen?
                  </Link>
                </div>
              )}
              </form>

              {!config.requiresAdmin && (
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full mt-4"
                  onClick={() => setIsLogin(!isLogin)}
                >
                  {isLogin ? "Noch kein Konto? Registrieren" : "Bereits registriert? Anmelden"}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
