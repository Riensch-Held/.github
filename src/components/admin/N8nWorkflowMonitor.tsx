import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Workflow, Clock, CheckCircle, XCircle } from "lucide-react";
import { format } from "date-fns";

interface WorkflowExecution {
  id: string;
  task_name: string;
  status: string;
  created_at: string | null;
  completed_at: string | null;
  details: Record<string, unknown> | null;
}

export default function N8nWorkflowMonitor() {
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchExecutions();

    const channel = supabase
      .channel('n8n_workflow_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'automation_tasks',
        },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'task_name' in payload.new) {
            const taskName = payload.new.task_name as string;
            if (taskName.startsWith('n8n:')) {
              fetchExecutions();
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchExecutions = async () => {
    try {
      const { data, error } = await supabase
        .from('automation_tasks')
        .select('*')
        .like('task_name', 'n8n:%')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      
      const typedData = (data || []).map(item => ({
        id: item.id,
        task_name: item.task_name,
        status: item.status,
        created_at: item.created_at,
        completed_at: item.completed_at,
        details: typeof item.details === 'object' && item.details !== null ? item.details as Record<string, unknown> : null,
      }));
      
      setExecutions(typedData);
    } catch (error) {
      console.error('Error fetching workflow executions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'running':
        return <Clock className="h-4 w-4 text-blue-500" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="default" className="bg-green-500">Erfolgreich</Badge>;
      case 'failed':
        return <Badge variant="destructive">Fehlgeschlagen</Badge>;
      case 'running':
        return <Badge variant="secondary">Läuft</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return <div>Lädt Workflow-Ausführungen...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Workflow className="h-5 w-5" />
          <div>
            <CardTitle>n8n Workflow Monitor</CardTitle>
            <CardDescription>
              Übersicht über ausgeführte n8n Workflows
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {executions.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Keine Workflow-Ausführungen gefunden
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Status</TableHead>
                <TableHead>Workflow</TableHead>
                <TableHead>Gestartet</TableHead>
                <TableHead>Abgeschlossen</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {executions.map((execution) => (
                <TableRow key={execution.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(execution.status)}
                      {getStatusBadge(execution.status)}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">
                    {execution.task_name.replace('n8n: ', '')}
                  </TableCell>
                  <TableCell>
                    {execution.created_at
                      ? format(new Date(execution.created_at), 'dd.MM.yyyy HH:mm')
                      : '-'}
                  </TableCell>
                  <TableCell>
                    {execution.completed_at
                      ? format(new Date(execution.completed_at), 'dd.MM.yyyy HH:mm')
                      : '-'}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                    {execution.details && typeof execution.details === 'object' && 'workflow' in execution.details
                      ? String(execution.details.workflow)
                      : 'N/A'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
