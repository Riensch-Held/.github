import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Webhook,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle,
  XCircle,
  Loader2,
  Activity,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface WebhookSubscription {
  id: string;
  subscription_id: string;
  entity_type: string;
  resource: string;
  change_type: string;
  is_active: boolean;
  expiration_date_time: string | null;
  created_at: string;
}

interface WebhookLog {
  id: string;
  subscription_id: string;
  change_type: string;
  resource: string;
  received_at: string;
  processed: boolean;
  error_message: string | null;
}

export const WebhookManager = () => {
  const [subscriptions, setSubscriptions] = useState<WebhookSubscription[]>([]);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<string>("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showLogsDialog, setShowLogsDialog] = useState(false);
  const { toast } = useToast();

  const entityTypes = [
    { value: "products", label: "Artikel (Items)", resource: "items" },
    { value: "orders", label: "Verkaufsaufträge (Sales Orders)", resource: "salesOrders" },
    { value: "customers", label: "Kunden (Customers)", resource: "customers" },
    { value: "invoices", label: "Rechnungen (Sales Invoices)", resource: "salesInvoices" },
  ];

  useEffect(() => {
    loadSubscriptions();
    loadLogs();

    // Set up realtime subscription for webhook logs
    const channel = supabase
      .channel("webhook-logs")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "bc_webhook_logs",
        },
        () => {
          loadLogs();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadSubscriptions = async () => {
    try {
      const { data, error } = await supabase
        .from("bc_webhook_subscriptions")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSubscriptions(data || []);
    } catch (error: any) {
      toast({
        title: "Fehler beim Laden",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async () => {
    try {
      const { data, error } = await supabase
        .from("bc_webhook_logs")
        .select("*")
        .order("received_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      setLogs(data || []);
    } catch (error: any) {
      console.error("Error loading logs:", error);
    }
  };

  const createSubscription = async () => {
    if (!selectedEntity) return;

    setCreating(true);
    try {
      const entity = entityTypes.find((e) => e.value === selectedEntity);
      if (!entity) throw new Error("Invalid entity type");

      const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-webhook-receiver`;
      const subscriptionId = `bc-webhook-${entity.value}-${Date.now()}`;

      // In a real implementation, you would call BC API to create the subscription
      // For now, we'll create a local record
      const { error } = await supabase
        .from("bc_webhook_subscriptions")
        .insert({
          subscription_id: subscriptionId,
          entity_type: entity.value,
          notification_url: webhookUrl,
          resource: entity.resource,
          change_type: "created,updated,deleted",
          client_state: `webhook-${Date.now()}`,
          is_active: true,
        });

      if (error) throw error;

      toast({
        title: "Webhook erstellt",
        description: `Webhook für ${entity.label} wurde erfolgreich registriert.`,
      });

      setShowCreateDialog(false);
      setSelectedEntity("");
      loadSubscriptions();
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  const deleteSubscription = async (id: string) => {
    try {
      const { error } = await supabase
        .from("bc_webhook_subscriptions")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast({
        title: "Webhook gelöscht",
        description: "Die Webhook-Subscription wurde entfernt.",
      });

      loadSubscriptions();
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Webhook className="h-5 w-5" />
                Webhook-Subscriptions
              </CardTitle>
              <CardDescription>
                Automatische Synchronisation bei BC-Änderungen
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowLogsDialog(true)}
              >
                <Activity className="h-4 w-4 mr-2" />
                Logs ({logs.length})
              </Button>
              <Button size="sm" onClick={() => setShowCreateDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Webhook erstellen
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {subscriptions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Webhook className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Keine Webhooks konfiguriert</p>
              <p className="text-sm mt-2">
                Erstellen Sie Webhooks für automatische Datensynchronisation
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Entität</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Änderungstyp</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Erstellt</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptions.map((subscription) => (
                  <TableRow key={subscription.id}>
                    <TableCell className="font-medium">
                      {entityTypes.find((e) => e.value === subscription.entity_type)
                        ?.label || subscription.entity_type}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {subscription.resource}
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-2 py-1 rounded">
                        {subscription.change_type}
                      </code>
                    </TableCell>
                    <TableCell>
                      {subscription.is_active ? (
                        <Badge variant="default" className="gap-1">
                          <CheckCircle className="h-3 w-3" />
                          Aktiv
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="gap-1">
                          <XCircle className="h-3 w-3" />
                          Inaktiv
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(subscription.created_at).toLocaleDateString("de-DE")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteSubscription(subscription.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Webhook URL Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Webhook-Endpunkt</CardTitle>
        </CardHeader>
        <CardContent>
          <code className="text-xs bg-muted p-3 rounded block break-all">
            {import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-webhook-receiver
          </code>
          <p className="text-xs text-muted-foreground mt-2">
            Verwenden Sie diese URL beim Registrieren von Webhooks in Business Central
          </p>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Webhook erstellen</DialogTitle>
            <DialogDescription>
              Wählen Sie die Entität, für die Sie Webhook-Benachrichtigungen erhalten
              möchten
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select value={selectedEntity} onValueChange={setSelectedEntity}>
              <SelectTrigger>
                <SelectValue placeholder="Entität auswählen..." />
              </SelectTrigger>
              <SelectContent>
                {entityTypes.map((entity) => (
                  <SelectItem key={entity.value} value={entity.value}>
                    {entity.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCreateDialog(false)}
              disabled={creating}
            >
              Abbrechen
            </Button>
            <Button onClick={createSubscription} disabled={!selectedEntity || creating}>
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Erstelle...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Erstellen
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Logs Dialog */}
      <Dialog open={showLogsDialog} onOpenChange={setShowLogsDialog}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Webhook-Logs</DialogTitle>
            <DialogDescription>
              Empfangene Webhook-Benachrichtigungen und Verarbeitungsstatus
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Zeitpunkt</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Änderung</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-sm">
                      {new Date(log.received_at).toLocaleString("de-DE")}
                    </TableCell>
                    <TableCell className="text-sm font-mono">
                      {log.resource.split("/").pop()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{log.change_type}</Badge>
                    </TableCell>
                    <TableCell>
                      {log.processed ? (
                        log.error_message ? (
                          <Badge variant="destructive" className="gap-1">
                            <XCircle className="h-3 w-3" />
                            Fehler
                          </Badge>
                        ) : (
                          <Badge variant="default" className="gap-1">
                            <CheckCircle className="h-3 w-3" />
                            Verarbeitet
                          </Badge>
                        )
                      ) : (
                        <Badge variant="secondary" className="gap-1">
                          <RefreshCw className="h-3 w-3 animate-spin" />
                          Verarbeitung...
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
          <DialogFooter>
            <Button onClick={() => setShowLogsDialog(false)}>Schließen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
