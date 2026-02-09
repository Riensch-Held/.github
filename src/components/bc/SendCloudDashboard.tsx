import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Package, RefreshCw, ExternalLink, Truck } from "lucide-react";

interface SendCloudShipment {
  id: string;
  order_number: string;
  tracking_number: string | null;
  tracking_url: string | null;
  carrier_name: string | null;
  status: string;
  shipment_date: string | null;
  label_url: string | null;
  estimated_delivery_date: string | null;
}

export const SendCloudDashboard = () => {
  const [shipments, setShipments] = useState<SendCloudShipment[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const { toast } = useToast();

  const fetchShipments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('sendcloud_shipments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setShipments(data || []);
    } catch (error) {
      console.error('Error fetching shipments:', error);
      toast({
        title: "Fehler",
        description: "Sendungen konnten nicht geladen werden",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const syncShipments = async () => {
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke('sendcloud-sync', {
        body: { action: 'sync_shipments' },
      });

      if (error) throw error;

      toast({
        title: "Erfolgreich",
        description: `${data.synced} Sendungen synchronisiert`,
      });

      await fetchShipments();
    } catch (error) {
      console.error('Error syncing shipments:', error);
      toast({
        title: "Fehler",
        description: "Synchronisierung fehlgeschlagen",
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, string> = {
      'pending': 'secondary',
      'created': 'default',
      'delivered': 'default',
      'in_transit': 'default',
      'ready_to_send': 'secondary',
      'shipped': 'default',
    };

    return (
      <Badge variant={statusMap[status] as any || 'secondary'}>
        {status}
      </Badge>
    );
  };

  useEffect(() => {
    fetchShipments();
  }, []);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                SendCloud Versandverwaltung
              </CardTitle>
              <CardDescription>
                Verfolgen und verwalten Sie Ihre Sendungen
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={fetchShipments}
                variant="outline"
                size="sm"
                disabled={loading}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                Aktualisieren
              </Button>
              <Button
                onClick={syncShipments}
                size="sm"
                disabled={syncing}
              >
                <Truck className={`h-4 w-4 mr-2 ${syncing ? 'animate-pulse' : ''}`} />
                Mit SendCloud synchronisieren
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {shipments.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>Keine Sendungen gefunden</p>
              <p className="text-sm mt-2">
                Klicken Sie auf "Mit SendCloud synchronisieren" um Sendungen abzurufen
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bestellnummer</TableHead>
                  <TableHead>Tracking-Nr.</TableHead>
                  <TableHead>Carrier</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Versanddatum</TableHead>
                  <TableHead>Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shipments.map((shipment) => (
                  <TableRow key={shipment.id}>
                    <TableCell className="font-medium">
                      {shipment.order_number}
                    </TableCell>
                    <TableCell>
                      {shipment.tracking_number || '-'}
                    </TableCell>
                    <TableCell>
                      {shipment.carrier_name || '-'}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(shipment.status)}
                    </TableCell>
                    <TableCell>
                      {shipment.shipment_date
                        ? new Date(shipment.shipment_date).toLocaleDateString('de-DE')
                        : '-'}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {shipment.tracking_url && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(shipment.tracking_url!, '_blank')}
                          >
                            <ExternalLink className="h-4 w-4 mr-1" />
                            Verfolgen
                          </Button>
                        )}
                        {shipment.label_url && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => window.open(shipment.label_url!, '_blank')}
                          >
                            <Package className="h-4 w-4 mr-1" />
                            Label
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};