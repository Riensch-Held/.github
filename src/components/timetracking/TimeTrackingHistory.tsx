import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

interface TimeTrackingHistoryProps {
  type: "flexitime" | "sick_leave" | "doctor_visit" | "business_trip" | "travel_expense";
}

const tableMap = {
  flexitime: "flexitime_records",
  sick_leave: "sick_leave_records",
  doctor_visit: "doctor_visits",
  business_trip: "business_trips",
  travel_expense: "travel_expenses",
};

const titleMap = {
  flexitime: "Gleitzeithistorie",
  sick_leave: "Krankmeldungen",
  doctor_visit: "Arztbesuche",
  business_trip: "Dienstreisen",
  travel_expense: "Reisekosten",
};

export default function TimeTrackingHistory({ type }: TimeTrackingHistoryProps) {
  const { toast } = useToast();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRecords();
  }, [type]);

  const fetchRecords = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const tableName = tableMap[type] as "flexitime_records" | "sick_leave_records" | "doctor_visits" | "business_trips" | "travel_expenses";
      const { data, error } = await supabase
        .from(tableName)
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      setRecords(data || []);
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

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: "secondary" as const,
      approved: "default" as const,
      rejected: "destructive" as const,
    };

    const labels: Record<string, string> = {
      pending: "Ausstehend",
      approved: "Genehmigt",
      rejected: "Abgelehnt",
    };

    const variant = variants[status as keyof typeof variants] || "secondary" as const;
    return <Badge variant={variant}>{labels[status] || status}</Badge>;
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
        <CardTitle>{titleMap[type]}</CardTitle>
        <CardDescription>Ihre letzten 10 Einträge</CardDescription>
      </CardHeader>
      <CardContent>
        {records.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">Keine Einträge vorhanden</p>
        ) : (
          <div className="space-y-4">
            {records.map((record) => (
              <div
                key={record.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="space-y-1">
                  {type === "flexitime" && (
                    <>
                      <p className="font-medium">
                        {format(new Date(record.date), "dd.MM.yyyy")} - {record.hours}h
                      </p>
                      {record.description && (
                        <p className="text-sm text-muted-foreground">{record.description}</p>
                      )}
                    </>
                  )}
                  {type === "sick_leave" && (
                    <>
                      <p className="font-medium">
                        {format(new Date(record.start_date), "dd.MM.yyyy")} -{" "}
                        {format(new Date(record.end_date), "dd.MM.yyyy")}
                      </p>
                      {record.reason && (
                        <p className="text-sm text-muted-foreground">{record.reason}</p>
                      )}
                    </>
                  )}
                  {type === "doctor_visit" && (
                    <>
                      <p className="font-medium">
                        {format(new Date(record.visit_date), "dd.MM.yyyy")} {record.start_time} -{" "}
                        {record.end_time}
                      </p>
                      {record.reason && (
                        <p className="text-sm text-muted-foreground">{record.reason}</p>
                      )}
                    </>
                  )}
                  {type === "business_trip" && (
                    <>
                      <p className="font-medium">{record.destination}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(record.start_date), "dd.MM.yyyy")} -{" "}
                        {format(new Date(record.end_date), "dd.MM.yyyy")}
                      </p>
                    </>
                  )}
                  {type === "travel_expense" && (
                    <>
                      <p className="font-medium">
                        {record.category} - {record.amount}€
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(record.expense_date), "dd.MM.yyyy")}
                      </p>
                    </>
                  )}
                </div>
                {record.status && getStatusBadge(record.status)}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
