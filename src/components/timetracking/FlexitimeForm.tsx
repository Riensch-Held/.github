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

const flexitimeSchema = z.object({
  date: z.date({
    required_error: "Datum ist erforderlich",
  }),
  hours: z.number({
    required_error: "Stunden sind erforderlich",
    invalid_type_error: "Bitte geben Sie eine gültige Zahl ein",
  })
    .min(-12, "Stunden müssen zwischen -12 und 24 liegen")
    .max(24, "Stunden müssen zwischen -12 und 24 liegen"),
  description: z.string()
    .max(500, "Beschreibung darf maximal 500 Zeichen lang sein")
    .optional(),
});

export default function FlexitimeForm() {
  const { toast } = useToast();
  const [date, setDate] = useState<Date>();
  const [hours, setHours] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      // Validate input
      const hoursNum = parseFloat(hours);
      const validationResult = flexitimeSchema.safeParse({
        date,
        hours: hoursNum,
        description: description.trim(),
      });

      if (!validationResult.success) {
        const errorMessages = validationResult.error.errors.map(err => err.message).join(", ");
        throw new Error(errorMessages);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("flexitime_records").insert({
        user_id: user.id,
        date: format(date!, "yyyy-MM-dd"),
        hours: hoursNum,
        description: description.trim() || null,
      });

      if (error) throw error;

      toast({
        title: "Erfolg",
        description: "Gleitzeitantrag wurde eingereicht",
      });

      setDate(undefined);
      setHours("");
      setDescription("");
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
        <CardTitle>Gleitzeit erfassen</CardTitle>
        <CardDescription>Erfassen Sie Ihre Gleitzeitstunden</CardDescription>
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
                    !date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "PPP") : "Datum wählen"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  initialFocus
                  className="pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label htmlFor="hours">Stunden</Label>
            <Input
              id="hours"
              type="number"
              step="0.5"
              min="-12"
              max="24"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="z.B. 2.5 oder -1.5"
              required
            />
            <p className="text-xs text-muted-foreground">
              Zwischen -12 und 24 Stunden
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Beschreibung (optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Optional: Beschreiben Sie die Gleitzeiterfassung"
            />
            <p className="text-xs text-muted-foreground">
              {description.length}/500 Zeichen
            </p>
          </div>

          <Button type="submit" className="w-full" disabled={!date || !hours || submitting}>
            {submitting ? "Wird eingereicht..." : "Antrag einreichen"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
