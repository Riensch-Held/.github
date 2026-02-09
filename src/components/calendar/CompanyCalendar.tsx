import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Plus, Trash2 } from "lucide-react";
import { format, isSameDay } from "date-fns";
import { de } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface CompanyEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_type: "holiday" | "event" | "meeting";
  department: string | null;
  created_by: string | null;
}

export default function CompanyCalendar() {
  const { toast } = useToast();
  const [events, setEvents] = useState<CompanyEvent[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [loading, setLoading] = useState(true);
  const [userDepartment, setUserDepartment] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    event_date: new Date(),
    event_type: "event" as "holiday" | "event" | "meeting",
    department: "all",
  });

  useEffect(() => {
    fetchUserDepartment();
    fetchEvents();
  }, []);

  const fetchUserDepartment = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setUserId(user.id);

      const { data: profile } = await supabase
        .from("profiles")
        .select("department_type")
        .eq("id", user.id)
        .single();

      if (profile) {
        setUserDepartment(profile.department_type);
      }
    } catch (error) {
      // Error fetching department - will show all events
    }
  };

  const fetchEvents = async () => {
    try {
      const { data, error } = await supabase
        .from("company_events")
        .select("*")
        .order("event_date", { ascending: true });

      if (error) throw error;

      // Filter events based on department
      const filteredEvents = ((data || []) as CompanyEvent[]).filter(
        (event) =>
          event.department === "all" ||
          event.department === userDepartment ||
          !event.department
      );

      setEvents(filteredEvents);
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

  const getEventsForDate = (date: Date) => {
    return events.filter((event) =>
      isSameDay(new Date(event.event_date), date)
    );
  };

  const selectedDateEvents = selectedDate ? getEventsForDate(selectedDate) : [];

  const handleCreateEvent = async () => {
    if (!newEvent.title || !newEvent.event_date) {
      toast({
        title: "Fehler",
        description: "Bitte füllen Sie alle Pflichtfelder aus",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from("company_events").insert({
        title: newEvent.title,
        description: newEvent.description,
        event_date: format(newEvent.event_date, "yyyy-MM-dd"),
        event_type: newEvent.event_type,
        department: newEvent.department,
        created_by: userId,
      });

      if (error) throw error;

      toast({
        title: "Erfolg",
        description: "Termin wurde erstellt",
      });

      setDialogOpen(false);
      setNewEvent({
        title: "",
        description: "",
        event_date: new Date(),
        event_type: "event",
        department: "all",
      });
      fetchEvents();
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

  const handleDeleteEvent = async (eventId: string) => {
    try {
      const { error } = await supabase
        .from("company_events")
        .delete()
        .eq("id", eventId);

      if (error) throw error;

      toast({
        title: "Erfolg",
        description: "Termin wurde gelöscht",
      });

      fetchEvents();
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getEventTypeBadge = (type: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive"; label: string }> = {
      holiday: { variant: "destructive", label: "Feiertag" },
      event: { variant: "default", label: "Event" },
      meeting: { variant: "secondary", label: "Termin" },
    };

    const config = variants[type] || variants.event;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const modifiers = {
    hasEvent: events.map((event) => new Date(event.event_date)),
  };

  const modifiersStyles = {
    hasEvent: {
      fontWeight: "bold",
      textDecoration: "underline",
    },
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" />
              <CardTitle>Unternehmenskalender</CardTitle>
            </div>
            <CardDescription>
              Feiertage und wichtige Termine
            </CardDescription>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Termin erstellen
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Neuen Termin erstellen</DialogTitle>
                <DialogDescription>
                  Erstellen Sie einen Termin für sich oder Ihr Team
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="title">Titel *</Label>
                  <Input
                    id="title"
                    value={newEvent.title}
                    onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                    placeholder="z.B. Team Meeting"
                  />
                </div>
                <div>
                  <Label htmlFor="description">Beschreibung</Label>
                  <Textarea
                    id="description"
                    value={newEvent.description}
                    onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                    placeholder="Optionale Beschreibung"
                  />
                </div>
                <div>
                  <Label>Datum *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !newEvent.event_date && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {newEvent.event_date ? (
                          format(newEvent.event_date, "dd. MMMM yyyy", { locale: de })
                        ) : (
                          <span>Datum wählen</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={newEvent.event_date}
                        onSelect={(date) => date && setNewEvent({ ...newEvent, event_date: date })}
                        locale={de}
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <Label htmlFor="event_type">Terminart *</Label>
                  <Select
                    value={newEvent.event_type}
                    onValueChange={(value: "holiday" | "event" | "meeting") =>
                      setNewEvent({ ...newEvent, event_type: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="event">Event</SelectItem>
                      <SelectItem value="meeting">Termin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="department">Sichtbarkeit *</Label>
                  <Select
                    value={newEvent.department}
                    onValueChange={(value) => setNewEvent({ ...newEvent, department: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Alle Abteilungen</SelectItem>
                      <SelectItem value={userDepartment}>Nur meine Abteilung</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={handleCreateEvent}
                  disabled={submitting || !newEvent.title || !newEvent.event_date}
                  className="w-full"
                >
                  {submitting ? "Wird erstellt..." : "Termin erstellen"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              locale={de}
              modifiers={modifiers}
              modifiersStyles={modifiersStyles}
              className="rounded-md border pointer-events-auto"
            />
          </div>

          <div className="space-y-4">
            <h3 className="font-semibold text-lg">
              {selectedDate
                ? format(selectedDate, "dd. MMMM yyyy", { locale: de })
                : "Datum wählen"}
            </h3>

            {selectedDateEvents.length > 0 ? (
              <div className="space-y-3">
                {selectedDateEvents.map((event) => (
                  <Card key={event.id} className="p-4">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <h4 className="font-medium">{event.title}</h4>
                          {event.created_by === userId && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Von Ihnen erstellt
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {getEventTypeBadge(event.event_type)}
                          {event.created_by === userId && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleDeleteEvent(event.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                      {event.description && (
                        <p className="text-sm text-muted-foreground">
                          {event.description}
                        </p>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">
                Keine Termine für diesen Tag
              </p>
            )}

            <div className="pt-4 border-t">
              <h4 className="font-medium mb-3">Kommende Termine</h4>
              <div className="space-y-2">
                {events
                  .filter((event) => new Date(event.event_date) >= new Date())
                  .slice(0, 5)
                  .map((event) => (
                    <div
                      key={event.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <span>{event.title}</span>
                      <span className="text-muted-foreground">
                        {format(new Date(event.event_date), "dd.MM.yyyy")}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
