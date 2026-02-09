import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { z } from "zod";

const inviteSchema = z.object({
  email: z.string().email("Ungültige E-Mail-Adresse"),
  full_name: z.string().min(1, "Name ist erforderlich"),
  department: z.string().min(1, "Abteilung ist erforderlich"),
  personnel_number: z.string().optional(),
});

export default function Invite() {
  const { toast } = useToast();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteData, setInviteData] = useState({
    full_name: "",
    department: "",
    department_type: "administration",
    personnel_number: "",
    is_admin: false,
  });

  const handleInvite = async () => {
    try {
      const validation = inviteSchema.safeParse({
        email: inviteEmail,
        full_name: inviteData.full_name,
        department: inviteData.department,
        personnel_number: inviteData.personnel_number,
      });

      if (!validation.success) {
        const errors = validation.error.errors.map(e => e.message).join(", ");
        toast({
          title: "Validierungsfehler",
          description: errors,
          variant: "destructive",
        });
        return;
      }

      const { error } = await supabase.functions.invoke("send-invitation", {
        body: {
          email: inviteEmail,
          full_name: inviteData.full_name,
          department: inviteData.department,
          department_type: inviteData.department_type,
          personnel_number: inviteData.personnel_number || null,
          is_admin: inviteData.is_admin,
        },
      });

      if (error) throw error;

      toast({
        title: "Einladung versendet",
        description: `Eine Einladung wurde an ${inviteEmail} gesendet.`,
      });

      setInviteEmail("");
      setInviteData({
        full_name: "",
        department: "",
        department_type: "administration",
        personnel_number: "",
        is_admin: false,
      });
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message || "Einladung konnte nicht versendet werden.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Benutzer einladen</h1>
        <p className="text-muted-foreground">
          Laden Sie neue Benutzer zur Plattform ein
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Neuen Benutzer einladen</CardTitle>
          <CardDescription>
            Senden Sie eine Einladung per E-Mail
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email">E-Mail-Adresse</Label>
              <Input
                id="invite-email"
                type="email"
                placeholder="benutzer@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-name">Vollständiger Name</Label>
              <Input
                id="invite-name"
                placeholder="Max Mustermann"
                value={inviteData.full_name}
                onChange={(e) => setInviteData({ ...inviteData, full_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-department">Abteilung</Label>
              <Input
                id="invite-department"
                placeholder="z.B. Verwaltung, IT"
                value={inviteData.department}
                onChange={(e) => setInviteData({ ...inviteData, department: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-type">Abteilungstyp</Label>
              <Select
                value={inviteData.department_type}
                onValueChange={(value) => setInviteData({ ...inviteData, department_type: value })}
              >
                <SelectTrigger id="invite-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="administration">Verwaltung</SelectItem>
                  <SelectItem value="production">Produktion</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-personnel">Personalnummer (optional)</Label>
              <Input
                id="invite-personnel"
                placeholder="12345"
                value={inviteData.personnel_number}
                onChange={(e) => setInviteData({ ...inviteData, personnel_number: e.target.value })}
              />
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="invite-admin"
                checked={inviteData.is_admin}
                onCheckedChange={(checked) =>
                  setInviteData({ ...inviteData, is_admin: checked as boolean })
                }
              />
              <Label htmlFor="invite-admin" className="cursor-pointer">
                Als Administrator einladen
              </Label>
            </div>
          </div>
          <Button onClick={handleInvite} className="w-full">
            Einladung senden
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
