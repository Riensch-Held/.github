import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { z } from "zod";

const sickLeaveSchema = z.object({
  startDate: z.date({
    required_error: "Startdatum ist erforderlich",
  }),
  endDate: z.date({
    required_error: "Enddatum ist erforderlich",
  }),
  reason: z.string()
    .max(500, "Grund darf maximal 500 Zeichen lang sein")
    .optional(),
  certificateRequired: z.boolean(),
}).refine((data) => data.endDate >= data.startDate, {
  message: "Enddatum muss nach oder am Startdatum liegen",
  path: ["endDate"],
});

export default function SickLeaveForm() {
  const { toast } = useToast();
  const [startDate, setStartDate] = useState<Date>();
  const [endDate, setEndDate] = useState<Date>();
  const [reason, setReason] = useState("");
  const [certificateRequired, setCertificateRequired] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Validate input
      const validationResult = sickLeaveSchema.safeParse({
        startDate,
        endDate,
        reason: reason.trim(),
        certificateRequired,
      });

      if (!validationResult.success) {
        const errorMessages = validationResult.error.errors.map(err => err.message).join(", ");
        throw new Error(errorMessages);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("sick_leave_records").insert({
        user_id: user.id,
        start_date: format(startDate!, "yyyy-MM-dd"),
        end_date: format(endDate!, "yyyy-MM-dd"),
        reason: reason.trim() || null,
        certificate_required: certificateRequired,
      });

      if (error) throw error;

      toast({
        title: "Erfolg",
        description: "Krankmeldung wurde eingereicht",
      });

      setStartDate(undefined);
      setEndDate(undefined);
      setReason("");
      setCertificateRequired(false);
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
        <CardTitle>Krankmeldung</CardTitle>
        <CardDescription>Melden Sie Ihre Krankheitsabwesenheit</CardDescription>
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
            <Label htmlFor="reason">Grund (optional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Optional: Beschreiben Sie den Grund für die Krankmeldung"
            />
            <p className="text-xs text-muted-foreground">
              {reason.length}/500 Zeichen
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="certificate"
              checked={certificateRequired}
              onCheckedChange={(checked) => setCertificateRequired(checked as boolean)}
            />
            <Label htmlFor="certificate" className="cursor-pointer">
              Attest erforderlich (ab 3 Tage)
            </Label>
          </div>

          <Button type="submit" className="w-full" disabled={!startDate || !endDate || submitting}>
            {submitting ? "Wird eingereicht..." : "Krankmeldung einreichen"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
