import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";

interface Task {
  id: string;
  task_type: string;
  task_name: string;
  status: string;
  tenant_name: string | null;
  started_at: string | null;
  completed_at: string | null;
  duration_seconds: number | null;
  records_processed: number;
  records_failed: number;
  error_message: string | null;
  created_at: string;
}

export default function TaskLogsTable() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTasks();

    // Subscribe to realtime changes
    const channel = supabase
      .channel('tasks-table-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'automation_tasks'
        },
        () => {
          fetchTasks();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchTasks = async () => {
    try {
      const { data, error } = await supabase
        .from("automation_tasks")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      setTasks(data || []);
    } catch (error) {
      console.error("Error fetching tasks:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline", text: string }> = {
      completed: { variant: "default", text: "Completed" },
      failed: { variant: "destructive", text: "Failed" },
      running: { variant: "secondary", text: "Running" },
      pending: { variant: "outline", text: "Pending" },
      cancelled: { variant: "outline", text: "Cancelled" },
    };

    const config = variants[status] || { variant: "outline", text: status };
    return <Badge variant={config.variant}>{config.text}</Badge>;
  };

  const getTaskTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      sales_report: "Sales Report",
      inventory_sync: "Inventory Sync",
      payment_reconciliation: "Payment Reconciliation",
      intercompany_invoice: "Intercompany Invoice",
      fee_report: "Fee Report",
    };
    return labels[type] || type;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-8">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <AlertCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No automation tasks found</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Task Name</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Tenant</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Processed</TableHead>
            <TableHead>Duration</TableHead>
            <TableHead>Started</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((task) => (
            <TableRow key={task.id}>
              <TableCell className="font-medium">{task.task_name}</TableCell>
              <TableCell>{getTaskTypeLabel(task.task_type)}</TableCell>
              <TableCell>{task.tenant_name || "—"}</TableCell>
              <TableCell>{getStatusBadge(task.status)}</TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="text-green-600">{task.records_processed} ✓</span>
                  {task.records_failed > 0 && (
                    <span className="text-red-600">{task.records_failed} ✗</span>
                  )}
                </div>
              </TableCell>
              <TableCell>
                {task.duration_seconds 
                  ? `${task.duration_seconds}s`
                  : "—"
                }
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {task.started_at 
                  ? format(new Date(task.started_at), "PPp", { locale: de })
                  : format(new Date(task.created_at), "PPp", { locale: de })
                }
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}