import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Save, UserPlus } from "lucide-react";

interface User {
  id: string;
  full_name: string;
  department_type: string;
}

interface BCModule {
  module_key: string;
  module_name: string;
  module_category: string;
}

interface UserAccess {
  module_key: string;
}

export default function BCModuleManagement() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [modules, setModules] = useState<BCModule[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedModules, setSelectedModules] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedUserId) {
      loadUserAccess(selectedUserId);
    }
  }, [selectedUserId]);

  const loadData = async () => {
    try {
      // Load administration users
      const { data: usersData, error: usersError } = await supabase
        .from("profiles")
        .select("id, full_name, department_type")
        .eq("department_type", "administration")
        .order("full_name");

      if (usersError) throw usersError;

      // Load BC modules
      const { data: modulesData, error: modulesError } = await supabase
        .from("bc_modules")
        .select("*")
        .order("module_category, module_name");

      if (modulesError) throw modulesError;

      setUsers(usersData || []);
      setModules(modulesData || []);
    } catch (error) {
      console.error("Error loading data:", error);
      toast.error("Fehler beim Laden der Daten");
    } finally {
      setLoading(false);
    }
  };

  const loadUserAccess = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("user_bc_access")
        .select("module_key")
        .eq("user_id", userId);

      if (error) throw error;

      const accessSet = new Set((data || []).map((a: UserAccess) => a.module_key));
      setSelectedModules(accessSet);
    } catch (error) {
      console.error("Error loading user access:", error);
      toast.error("Fehler beim Laden der Benutzerrechte");
    }
  };

  const toggleModule = (moduleKey: string) => {
    const newSet = new Set(selectedModules);
    if (newSet.has(moduleKey)) {
      newSet.delete(moduleKey);
    } else {
      newSet.add(moduleKey);
    }
    setSelectedModules(newSet);
  };

  const handleSave = async () => {
    if (!selectedUserId) {
      toast.error("Bitte wählen Sie einen Benutzer aus");
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Nicht authentifiziert");

      // Delete existing access
      const { error: deleteError } = await supabase
        .from("user_bc_access")
        .delete()
        .eq("user_id", selectedUserId);

      if (deleteError) throw deleteError;

      // Insert new access
      if (selectedModules.size > 0) {
        const accessRecords = Array.from(selectedModules).map(moduleKey => ({
          user_id: selectedUserId,
          module_key: moduleKey,
          granted_by: user.id
        }));

        const { error: insertError } = await supabase
          .from("user_bc_access")
          .insert(accessRecords);

        if (insertError) throw insertError;
      }

      toast.success("BC-Modulrechte erfolgreich aktualisiert");
    } catch (error) {
      console.error("Error saving access:", error);
      toast.error("Fehler beim Speichern der Rechte");
    } finally {
      setSaving(false);
    }
  };

  const groupedModules = modules.reduce((acc, module) => {
    if (!acc[module.module_category]) {
      acc[module.module_category] = [];
    }
    acc[module.module_category].push(module);
    return acc;
  }, {} as Record<string, BCModule[]>);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="w-5 h-5" />
          BC-Modulverwaltung
        </CardTitle>
        <CardDescription>
          Weisen Sie Verwaltungsbenutzern Zugriff auf Business Central Module zu
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* User Selection */}
        <div className="space-y-2">
          <Label>Benutzer auswählen</Label>
          <Select value={selectedUserId} onValueChange={setSelectedUserId}>
            <SelectTrigger>
              <SelectValue placeholder="Wählen Sie einen Benutzer..." />
            </SelectTrigger>
            <SelectContent>
              {users.map((user) => (
                <SelectItem key={user.id} value={user.id}>
                  {user.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedUserId && (
          <>
            {/* Module Selection */}
            <div className="space-y-4">
              <Label className="text-base font-semibold">Verfügbare Module</Label>
              {Object.entries(groupedModules).map(([category, categoryModules]) => (
                <div key={category} className="space-y-3">
                  <h3 className="font-semibold text-sm text-muted-foreground border-b pb-2">
                    {category}
                  </h3>
                  <div className="grid gap-3 pl-4">
                    {categoryModules.map((module) => (
                      <div key={module.module_key} className="flex items-start space-x-3">
                        <Checkbox
                          id={module.module_key}
                          checked={selectedModules.has(module.module_key)}
                          onCheckedChange={() => toggleModule(module.module_key)}
                        />
                        <div className="grid gap-1.5 leading-none">
                          <label
                            htmlFor={module.module_key}
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                          >
                            {module.module_name}
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t">
              <Button onClick={handleSave} disabled={saving} className="w-full">
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Wird gespeichert...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Rechte speichern
                  </>
                )}
              </Button>
            </div>
          </>
        )}

        {users.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            Keine Verwaltungsbenutzer gefunden
          </div>
        )}
      </CardContent>
    </Card>
  );
}