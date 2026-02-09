import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const doctorVisitSchema = z.object({
  visitDate: z.date({
    required_error: "Besuchsdatum ist erforderlich",
  }),
  startTime: z.string()
    .regex(timeRegex, "Ungültiges Zeitformat (HH:MM)"),
  endTime: z.string()
    .regex(timeRegex, "Ungültiges Zeitformat (HH:MM)"),
  reason: z.string()
    .max(500, "Grund darf maximal 500 Zeichen lang sein")
    .optional(),
}).refine((data) => {
  if (data.startTime && data.endTime) {
    return data.endTime > data.startTime;
  }
  return true;
}, {
  message: "Endzeit muss nach der Startzeit liegen",
  path: ["endTime"],
});

export default function DoctorVisitForm() {
  const { toast } = useToast();
  const [visitDate, setVisitDate] = useState<Date>();
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Validate input
      const validationResult = doctorVisitSchema.safeParse({
        visitDate,
        startTime: startTime.trim(),
        endTime: endTime.trim(),
        reason: reason.trim(),
      });

      if (!validationResult.success) {
        const errorMessages = validationResult.error.errors.map(err => err.message).join(", ");
        throw new Error(errorMessages);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("doctor_visits").insert({
        user_id: user.id,
        visit_date: format(visitDate!, "yyyy-MM-dd"),
        start_time: startTime.trim(),
        end_time: endTime.trim(),
        reason: reason.trim() || null,
      });

      if (error) throw error;

      toast({
        title: "Erfolg",
        description: "Arztbesuch wurde erfasst",
      });

      setVisitDate(undefined);
      setStartTime("");
      setEndTime("");
      setReason("");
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
        <CardTitle>Arztbesuch</CardTitle>
        <CardDescription>Erfassen Sie Ihren Arzttermin</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Datum</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !visitDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {visitDate ? format(visitDate, "PPP") : "Datum wählen"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={visitDate}
                  onSelect={setVisitDate}
                  initialFocus
                  className="pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start_time">Von (Uhrzeit)</Label>
              <Input
                id="start_time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="end_time">Bis (Uhrzeit)</Label>
              <Input
                id="end_time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Grund (optional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Optional: Beschreiben Sie den Grund für den Arztbesuch"
            />
            <p className="text-xs text-muted-foreground">
              {reason.length}/500 Zeichen
            </p>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!visitDate || !startTime || !endTime || submitting}
          >
            {submitting ? "Wird eingereicht..." : "Arztbesuch erfassen"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
