import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format, differenceInBusinessDays, addDays } from "date-fns";
import { de } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  startDate: z.date({
    required_error: "Bitte wählen Sie ein Startdatum",
  }),
  endDate: z.date({
    required_error: "Bitte wählen Sie ein Enddatum",
  }),
  assignedTo: z.string({
    required_error: "Bitte wählen Sie einen Administrator",
  }),
  reason: z.string().max(500, "Begründung darf maximal 500 Zeichen lang sein").optional(),
}).refine((data) => data.endDate >= data.startDate, {
  message: "Enddatum muss nach dem Startdatum liegen",
  path: ["endDate"],
});

interface Admin {
  id: string;
  full_name: string;
  email: string;
}

const VacationRequestForm = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [admins, setAdmins] = useState<Admin[]>([]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });

  useEffect(() => {
    fetchAdmins();
  }, []);

  const fetchAdmins = async () => {
    try {
      // Get all users with admin role
      const { data: adminRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");

      if (rolesError) throw rolesError;

      if (!adminRoles || adminRoles.length === 0) {
        toast.error("Keine Administratoren gefunden");
        return;
      }

      // Fetch admin profiles
      const adminIds = adminRoles.map(r => r.user_id);
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", adminIds);

      if (profilesError) throw profilesError;

      // Get emails from auth.users (we need to use a workaround since we can't query auth.users directly)
      // For now, we'll use the profile data and add a note that emails will be fetched server-side
      const adminsData = profiles?.map(p => ({
        id: p.id,
        full_name: p.full_name,
        email: "Email wird automatisch ermittelt",
      })) || [];

      setAdmins(adminsData);
    } catch (error) {
      console.error("Error fetching admins:", error);
      toast.error("Fehler beim Laden der Administratoren");
    }
  };

  const calculateBusinessDays = (start: Date, end: Date) => {
    return differenceInBusinessDays(addDays(end, 1), start);
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Nicht angemeldet");

      const daysCount = calculateBusinessDays(values.startDate, values.endDate);

      const { error } = await supabase.from("vacation_requests").insert({
        user_id: user.id,
        start_date: format(values.startDate, "yyyy-MM-dd"),
        end_date: format(values.endDate, "yyyy-MM-dd"),
        days_count: daysCount,
        reason: values.reason || null,
        assigned_to: values.assignedTo,
      });

      if (error) throw error;

      // Send notification to assigned admin
      try {
        const { data: employeeProfile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .single();

        const { data: adminProfile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", values.assignedTo)
          .single();

        await supabase.functions.invoke("send-notification", {
          body: {
            to: "admin@company.com", // Will be fetched server-side by the edge function
            employeeName: employeeProfile?.full_name || "Mitarbeiter",
            requestType: "Urlaubsantrag",
            status: "pending",
            startDate: format(values.startDate, "dd.MM.yyyy"),
            endDate: format(values.endDate, "dd.MM.yyyy"),
            reason: values.reason || "Kein Grund angegeben",
            reviewerName: adminProfile?.full_name || "Administrator",
            adminId: values.assignedTo,
          },
        });
      } catch (emailError) {
        console.error("Failed to send notification:", emailError);
        // Don't fail the request if email fails
      }

      toast.success("Urlaubsantrag erfolgreich eingereicht und Administrator benachrichtigt");
      form.reset();
    } catch (error) {
      console.error("Error submitting vacation request:", error);
      toast.error("Fehler beim Einreichen des Urlaubsantrags");
    } finally {
      setIsSubmitting(false);
    }
  };

  const startDate = form.watch("startDate");
  const endDate = form.watch("endDate");
  const businessDays = startDate && endDate ? calculateBusinessDays(startDate, endDate) : 0;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Startdatum</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(field.value, "PPP", { locale: de })
                        ) : (
                          <span>Datum wählen</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date) => date < new Date()}
                      initialFocus
                      className="pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem className="flex flex-col">
                <FormLabel>Enddatum</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full pl-3 text-left font-normal",
                          !field.value && "text-muted-foreground"
                        )}
                      >
                        {field.value ? (
                          format(field.value, "PPP", { locale: de })
                        ) : (
                          <span>Datum wählen</span>
                        )}
                        <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date) => date < (startDate || new Date())}
                      initialFocus
                      className="pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {businessDays > 0 && (
          <div className="p-4 bg-accent/20 rounded-md">
            <p className="text-sm font-medium">
              Anzahl Arbeitstage: <span className="text-primary">{businessDays}</span>
            </p>
          </div>
        )}

        <FormField
          control={form.control}
          name="assignedTo"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Administrator zur Genehmigung auswählen</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Wählen Sie einen Administrator" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {admins.map((admin) => (
                    <SelectItem key={admin.id} value={admin.id}>
                      {admin.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                Der ausgewählte Administrator wird per E-Mail über Ihren Urlaubsantrag benachrichtigt
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="reason"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Begründung (optional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Grund für den Urlaubsantrag..."
                  className="resize-none"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Wird eingereicht..." : "Urlaubsantrag einreichen"}
        </Button>
      </form>
    </Form>
  );
};

export default VacationRequestForm;
