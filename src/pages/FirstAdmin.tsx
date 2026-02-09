import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const FirstAdmin = () => {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
    department: "Verwaltung",
    personnelNumber: "",
  });
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Registriere den Benutzer
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/admin`,
          data: {
            full_name: formData.fullName,
          },
        },
      });

      // If user already exists, try to assign admin role
      if (authError && authError.message.includes("User already registered")) {
        // Sign in to get the user ID
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        });

        if (signInError) {
          throw new Error("Benutzer existiert bereits. Bitte verwenden Sie das korrekte Passwort oder melden Sie sich direkt an.");
        }

        if (!signInData.user) {
          throw new Error("Benutzer konnte nicht gefunden werden");
        }

        // Assign admin role using security definer function
        const { error: roleError } = await supabase.rpc("assign_admin_role", {
          _user_id: signInData.user.id,
        });

        // Sign out after assigning role
        await supabase.auth.signOut();

        if (roleError) {
          console.error("Role assignment error:", roleError);
          throw roleError;
        }

        toast({
          title: "Erfolg",
          description: `Admin-Rechte wurden ${formData.email} zugewiesen. Sie können sich jetzt als Administrator anmelden.`,
        });

        setFormData({
          email: "",
          password: "",
          fullName: "",
          department: "Verwaltung",
          personnelNumber: "",
        });
        
        setLoading(false);
        return;
      }

      if (authError) throw authError;
      if (!authData.user) throw new Error("Benutzer konnte nicht erstellt werden");

      // Erstelle das Profil (Admin-Rechte werden automatisch vergeben, wenn dies der erste Benutzer ist)
      const { error: profileError } = await supabase
        .from("profiles")
        .insert({
          id: authData.user.id,
          full_name: formData.fullName,
          department: formData.department,
          personnel_number: formData.personnelNumber,
        });

      if (profileError) throw profileError;

      // Manually assign admin role using security definer function
      const { error: roleError } = await supabase.rpc("assign_admin_role", {
        _user_id: authData.user.id,
      });

      if (roleError) {
        console.error("Role assignment error:", roleError);
        throw roleError;
      }

      toast({
        title: "Erfolg",
        description: `Admin-Account für ${formData.email} wurde erstellt. Sie können sich jetzt anmelden.`,
      });

      // Clear form for next admin
      setFormData({
        email: "",
        password: "",
        fullName: "",
        department: "Verwaltung",
        personnelNumber: "",
      });
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message || "Ein Fehler ist aufgetreten",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Admin erstellen</CardTitle>
          <CardDescription>
            Erstellen Sie Administrator-Accounts. Alle über diese Seite erstellten Benutzer erhalten automatisch Admin-Rechte.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-Mail</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Passwort</Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fullName">Vollständiger Name</Label>
              <Input
                id="fullName"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="department">Abteilung</Label>
              <Input
                id="department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="personnelNumber">Personalnummer</Label>
              <Input
                id="personnelNumber"
                value={formData.personnelNumber}
                onChange={(e) => setFormData({ ...formData, personnelNumber: e.target.value })}
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Erstelle Account..." : "Admin-Account erstellen"}
            </Button>
          </form>
          
          <div className="mt-4 text-center">
            <Button variant="outline" onClick={() => navigate("/auth/admin")} className="w-full">
              Zur Anmeldung
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default FirstAdmin;
