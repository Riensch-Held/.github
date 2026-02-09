import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Mail, Send } from "lucide-react";

export default function EmailTest() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState("Urlaubsantrag");
  const [status, setStatus] = useState<"approved" | "rejected">("approved");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setResult(null);

    try {
      console.log("Testing email notification to:", email);

      const { data, error } = await supabase.functions.invoke("send-notification", {
        body: {
          to: email,
          employeeName: "Test Benutzer",
          requestType: requestType,
          status: status,
          startDate: "01.01.2025",
          endDate: "15.01.2025",
          reason: "Dies ist eine Test-E-Mail aus der Urlaubsverwaltung",
          reviewerName: "System Administrator",
        },
      });

      if (error) {
        console.error("Email error:", error);
        throw error;
      }

      console.log("Email response:", data);
      setResult(data);

      toast({
        title: "Erfolg!",
        description: `Test-E-Mail wurde an ${email} gesendet`,
      });
    } catch (error: any) {
      console.error("Error sending test email:", error);
      toast({
        title: "Fehler",
        description: error.message || "E-Mail konnte nicht gesendet werden",
        variant: "destructive",
      });
      setResult({ error: error.message });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/admin")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-3">
            <Mail className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-3xl font-bold">E-Mail Test</h1>
              <p className="text-muted-foreground">Testen Sie die E-Mail-Benachrichtigungen</p>
            </div>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Test-E-Mail senden</CardTitle>
            <CardDescription>
              Senden Sie eine Test-Benachrichtigung an eine E-Mail-Adresse
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleTestEmail} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-Mail-Adresse *</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ihre-email@beispiel.de"
                  required
                />
                <p className="text-sm text-muted-foreground">
                  Geben Sie die E-Mail-Adresse ein, an die die Test-Nachricht gesendet werden soll
                </p>
              </div>

              <div className="space-y-2">
                <Label>Antragstyp</Label>
                <Select value={requestType} onValueChange={setRequestType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Urlaubsantrag">Urlaubsantrag</SelectItem>
                    <SelectItem value="Gleitzeit">Gleitzeit</SelectItem>
                    <SelectItem value="Krankmeldung">Krankmeldung</SelectItem>
                    <SelectItem value="Arztbesuch">Arztbesuch</SelectItem>
                    <SelectItem value="Dienstreise">Dienstreise</SelectItem>
                    <SelectItem value="Reisekosten">Reisekosten</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as "approved" | "rejected")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="approved">Genehmigt</SelectItem>
                    <SelectItem value="rejected">Abgelehnt</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" className="w-full" disabled={sending || !email}>
                <Send className="h-4 w-4 mr-2" />
                {sending ? "Wird gesendet..." : "Test-E-Mail senden"}
              </Button>
            </form>

            {result && (
              <div className="mt-6 p-4 rounded-lg bg-muted">
                <h3 className="font-semibold mb-2">Ergebnis:</h3>
                <pre className="text-sm overflow-auto max-h-96 bg-background p-4 rounded">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50/50">
          <CardHeader>
            <CardTitle className="text-blue-900">Hinweise</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-blue-900">
            <p>• Die Test-E-Mail wird als "genehmigter Urlaubsantrag" formatiert</p>
            <p>• Überprüfen Sie auch Ihren Spam-Ordner</p>
            <p>• Die E-Mail kommt von: Urlaubsverwaltung &lt;onboarding@resend.dev&gt;</p>
            <p>• Bei Fehlern überprüfen Sie den Resend API-Key in den Secrets</p>
          </CardContent>
        </Card>

        <Card className="border-yellow-200 bg-yellow-50/50">
          <CardHeader>
            <CardTitle className="text-yellow-900">Resend Konfiguration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-yellow-900">
            <p><strong>API-Key Status:</strong> Konfiguriert ✓</p>
            <p><strong>Edge Function:</strong> send-notification</p>
            <p><strong>Absender:</strong> onboarding@resend.dev (Resend Test-Domain)</p>
            <p className="pt-2 border-t border-yellow-200">
              <strong>Produktiv-Hinweis:</strong> Für den Produktivbetrieb sollten Sie Ihre eigene Domain in Resend verifizieren und als Absender konfigurieren.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
