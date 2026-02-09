import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { z } from "zod";

const businessTripSchema = z.object({
  startDate: z.date({
    required_error: "Startdatum ist erforderlich",
  }),
  endDate: z.date({
    required_error: "Enddatum ist erforderlich",
  }),
  destination: z.string()
    .trim()
    .min(1, "Ziel ist erforderlich")
    .max(200, "Ziel darf maximal 200 Zeichen lang sein"),
  purpose: z.string()
    .trim()
    .min(1, "Zweck ist erforderlich")
    .max(500, "Zweck darf maximal 500 Zeichen lang sein"),
  estimatedCost: z.number({
    required_error: "Geschätzte Kosten sind erforderlich",
    invalid_type_error: "Bitte geben Sie eine gültige Zahl ein",
  })
    .min(0, "Kosten können nicht negativ sein")
    .max(100000, "Kosten dürfen 100.000 € nicht überschreiten"),
  assignedTo: z.string()
    .min(1, "Bitte wählen Sie einen Administrator"),
}).refine((data) => data.endDate >= data.startDate, {
  message: "Enddatum muss nach oder am Startdatum liegen",
  path: ["endDate"],
});

interface Admin {
  id: string;
  full_name: string;
}

export default function BusinessTripForm() {
  const { toast } = useToast();
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [destination, setDestination] = useState("");
  const [purpose, setPurpose] = useState("");
  const [estimatedCost, setEstimatedCost] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchAdmins();
  }, []);

  const fetchAdmins = async () => {
    try {
      const { data: adminRoles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");

      if (adminRoles && adminRoles.length > 0) {
        const adminIds = adminRoles.map((role) => role.user_id);
        const { data: adminProfiles } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", adminIds);

        if (adminProfiles) {
          setAdmins(adminProfiles);
        }
      }
    } catch (error) {
      console.error("Error fetching admins:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Validate input
      const costNum = parseFloat(estimatedCost);
      const validationResult = businessTripSchema.safeParse({
        startDate,
        endDate,
        destination: destination.trim(),
        purpose: purpose.trim(),
        estimatedCost: costNum,
        assignedTo,
      });

      if (!validationResult.success) {
        const errorMessages = validationResult.error.errors.map(err => err.message).join(", ");
        throw new Error(errorMessages);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: userProfile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .single();

      const { error } = await supabase.from("business_trips").insert({
        user_id: user.id,
        start_date: format(startDate!, "yyyy-MM-dd"),
        end_date: format(endDate!, "yyyy-MM-dd"),
        destination: destination.trim(),
        purpose: purpose.trim(),
        estimated_cost: costNum,
        assigned_to: assignedTo || null,
      });

      if (error) throw error;

      // Send email notification to assigned admin
      if (assignedTo) {
        try {
          await supabase.functions.invoke("send-notification", {
            body: {
              adminId: assignedTo,
              employeeName: userProfile?.full_name || user.email,
              requestType: "Dienstreise",
              startDate: format(startDate!, "dd.MM.yyyy"),
              endDate: format(endDate!, "dd.MM.yyyy"),
              status: "pending",
              reason: `${destination} - ${purpose}`,
            },
          });
        } catch (emailError) {
          // Email notification failed - trip still submitted
        }
      }

      toast({
        title: "Erfolg",
        description: "Dienstreiseantrag wurde eingereicht",
      });

      setStartDate(undefined);
      setEndDate(undefined);
      setDestination("");
      setPurpose("");
      setEstimatedCost("");
      setAssignedTo("");
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dienstreise</CardTitle>
        <CardDescription>Dienstreise beantragen</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Von</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !startDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : "Startdatum"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={setStartDate}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Bis</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !endDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "PPP") : "Enddatum"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={setEndDate}
                    disabled={(date) => startDate ? date < startDate : false}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="destination">Zielort</Label>
            <Input
              id="destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              maxLength={200}
              placeholder="z.B. Berlin, Deutschland"
              required
            />
            <p className="text-xs text-muted-foreground">
              {destination.length}/200 Zeichen
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="purpose">Zweck der Reise</Label>
            <Textarea
              id="purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Beschreiben Sie den Zweck der Geschäftsreise"
              required
            />
            <p className="text-xs text-muted-foreground">
              {purpose.length}/500 Zeichen
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="estimated_cost">Geschätzte Kosten (€)</Label>
            <Input
              id="estimated_cost"
              type="number"
              step="0.01"
              min="0"
              max="100000"
              value={estimatedCost}
              onChange={(e) => setEstimatedCost(e.target.value)}
              placeholder="Optional"
            />
            <p className="text-xs text-muted-foreground">
              Maximal 100.000 €
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="assigned_to">Zugewiesen an (Administrator)</Label>
            <Select value={assignedTo} onValueChange={setAssignedTo}>
              <SelectTrigger>
                <SelectValue placeholder="Wählen Sie einen Administrator" />
              </SelectTrigger>
              <SelectContent>
                {admins.map((admin) => (
                  <SelectItem key={admin.id} value={admin.id}>
                    {admin.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!startDate || !endDate || !destination || !purpose || !assignedTo || submitting}
          >
            {submitting ? "Wird eingereicht..." : "Dienstreise beantragen"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
