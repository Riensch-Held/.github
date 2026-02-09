import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { Bell } from "lucide-react";

interface Notification {
  id: string;
  type: string;
  employeeName: string;
  status: string;
  createdAt: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}

const NotificationsOverview = () => {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAllNotifications();
    
    // Set up realtime subscriptions
    const channels = [
      supabase
        .channel('vacation_requests_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'vacation_requests' }, () => {
          fetchAllNotifications();
        })
        .subscribe(),
      
      supabase
        .channel('business_trips_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'business_trips' }, () => {
          fetchAllNotifications();
        })
        .subscribe(),
      
      supabase
        .channel('doctor_visits_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'doctor_visits' }, () => {
          fetchAllNotifications();
        })
        .subscribe(),
      
      supabase
        .channel('sick_leave_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'sick_leave_records' }, () => {
          fetchAllNotifications();
        })
        .subscribe(),
      
      supabase
        .channel('flexitime_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'flexitime_records' }, () => {
          fetchAllNotifications();
        })
        .subscribe(),
      
      supabase
        .channel('travel_expenses_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'travel_expenses' }, () => {
          fetchAllNotifications();
        })
        .subscribe(),
    ];

    return () => {
      channels.forEach(channel => supabase.removeChannel(channel));
    };
  }, []);

  const fetchAllNotifications = async () => {
    try {
      setLoading(true);
      const allNotifications: Notification[] = [];

      // Fetch vacation requests
      const { data: vacationRequests } = await supabase
        .from("vacation_requests")
        .select("*, profiles!vacation_requests_user_id_fkey(full_name)")
        .order("created_at", { ascending: false });

      if (vacationRequests) {
        vacationRequests.forEach((req: any) => {
          allNotifications.push({
            id: req.id,
            type: "Urlaubsantrag",
            employeeName: req.profiles?.full_name || "Unbekannt",
            status: req.status,
            createdAt: req.created_at,
            startDate: req.start_date,
            endDate: req.end_date,
            description: `${req.days_count} Tage`,
          });
        });
      }

      // Fetch business trips
      const { data: businessTrips } = await supabase
        .from("business_trips")
        .select("*, profiles!business_trips_user_id_fkey(full_name)")
        .order("created_at", { ascending: false });

      if (businessTrips) {
        businessTrips.forEach((trip: any) => {
          allNotifications.push({
            id: trip.id,
            type: "Dienstreise",
            employeeName: trip.profiles?.full_name || "Unbekannt",
            status: trip.status,
            createdAt: trip.created_at,
            startDate: trip.start_date,
            endDate: trip.end_date,
            description: trip.destination,
          });
        });
      }

      // Fetch doctor visits
      const { data: doctorVisits } = await supabase
        .from("doctor_visits")
        .select("*, profiles!doctor_visits_user_id_fkey(full_name)")
        .order("created_at", { ascending: false });

      if (doctorVisits) {
        doctorVisits.forEach((visit: any) => {
          allNotifications.push({
            id: visit.id,
            type: "Arztbesuch",
            employeeName: visit.profiles?.full_name || "Unbekannt",
            status: visit.status,
            createdAt: visit.created_at,
            startDate: visit.visit_date,
            description: visit.reason || "Kein Grund angegeben",
          });
        });
      }

      // Fetch sick leave records
      const { data: sickLeaves } = await supabase
        .from("sick_leave_records")
        .select("*, profiles!sick_leave_records_user_id_fkey(full_name)")
        .order("created_at", { ascending: false });

      if (sickLeaves) {
        sickLeaves.forEach((leave: any) => {
          allNotifications.push({
            id: leave.id,
            type: "Krankmeldung",
            employeeName: leave.profiles?.full_name || "Unbekannt",
            status: leave.status,
            createdAt: leave.created_at,
            startDate: leave.start_date,
            endDate: leave.end_date,
            description: leave.reason || "Kein Grund angegeben",
          });
        });
      }

      // Fetch flexitime records
      const { data: flexitimeRecords } = await supabase
        .from("flexitime_records")
        .select("*, profiles!flexitime_records_user_id_fkey(full_name)")
        .order("created_at", { ascending: false });

      if (flexitimeRecords) {
        flexitimeRecords.forEach((record: any) => {
          allNotifications.push({
            id: record.id,
            type: "Gleitzeiterfassung",
            employeeName: record.profiles?.full_name || "Unbekannt",
            status: record.status,
            createdAt: record.created_at,
            startDate: record.date,
            description: `${record.hours} Stunden`,
          });
        });
      }

      // Fetch travel expenses
      const { data: travelExpenses } = await supabase
        .from("travel_expenses")
        .select("*, profiles!travel_expenses_user_id_fkey(full_name)")
        .order("created_at", { ascending: false });

      if (travelExpenses) {
        travelExpenses.forEach((expense: any) => {
          allNotifications.push({
            id: expense.id,
            type: "Reisekostenabrechnung",
            employeeName: expense.profiles?.full_name || "Unbekannt",
            status: expense.status,
            createdAt: expense.created_at,
            startDate: expense.expense_date,
            description: `${expense.category} - ${expense.amount}€`,
          });
        });
      }

      // Sort all notifications by creation date (newest first)
      allNotifications.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      setNotifications(allNotifications);
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: "Benachrichtigungen konnten nicht geladen werden",
        variant: "destructive",
      });
      console.error("Error fetching notifications:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline">Ausstehend</Badge>;
      case "approved":
        return <Badge className="bg-green-500">Genehmigt</Badge>;
      case "rejected":
        return <Badge variant="destructive">Abgelehnt</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          <CardTitle>Alle Benachrichtigungen</CardTitle>
        </div>
        <CardDescription>
          Übersicht aller Anfragen und deren Einreichungszeit
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Typ</TableHead>
              <TableHead>Mitarbeiter</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Eingereicht am</TableHead>
              <TableHead>Zeitraum</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {notifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  Keine Benachrichtigungen vorhanden
                </TableCell>
              </TableRow>
            ) : (
              notifications.map((notification) => (
                <TableRow key={`${notification.type}-${notification.id}`}>
                  <TableCell className="font-medium">{notification.type}</TableCell>
                  <TableCell>{notification.employeeName}</TableCell>
                  <TableCell>{getStatusBadge(notification.status)}</TableCell>
                  <TableCell>
                    {format(new Date(notification.createdAt), "dd.MM.yyyy HH:mm", { locale: de })}
                  </TableCell>
                  <TableCell>
                    {notification.startDate && (
                      <>
                        {format(new Date(notification.startDate), "dd.MM.yyyy", { locale: de })}
                        {notification.endDate && (
                          <> - {format(new Date(notification.endDate), "dd.MM.yyyy", { locale: de })}</>
                        )}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {notification.description}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
};

export default NotificationsOverview;
