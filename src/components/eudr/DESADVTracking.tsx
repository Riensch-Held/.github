import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Package, Truck, Link as LinkIcon, Calendar, MapPin, FileText, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface DESADVMessage {
  id: string;
  bc_document_number: string;
  despatch_advice_number: string;
  despatch_date: string;
  delivery_date: string | null;
  supplier_name: string;
  consignee_name: string;
  carrier_name: string | null;
  tracking_number: string | null;
  gross_weight_kg: number | null;
  number_of_packages: number | null;
  status: string;
  processed: boolean;
  eudr_lot_id: string | null;
  eudr_dds_id: string | null;
  line_items: any;
  notes: string | null;
  created_at: string;
}

interface DESADVTrackingProps {
  lotId?: string;
  ddsId?: string;
}

export function DESADVTracking({ lotId, ddsId }: DESADVTrackingProps) {
  const [messages, setMessages] = useState<DESADVMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState<DESADVMessage | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchDESADVMessages();
    
    // Subscribe to realtime updates
    const channel = supabase
      .channel('desadv-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'desadv_messages',
          filter: lotId ? `eudr_lot_id=eq.${lotId}` : ddsId ? `eudr_dds_id=eq.${ddsId}` : undefined
        },
        () => fetchDESADVMessages()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [lotId, ddsId]);

  const fetchDESADVMessages = async () => {
    try {
      let query = supabase
        .from('desadv_messages')
        .select('*')
        .order('despatch_date', { ascending: false });

      if (lotId) {
        query = query.eq('eudr_lot_id', lotId);
      } else if (ddsId) {
        query = query.eq('eudr_dds_id', ddsId);
      }

      const { data, error } = await query;

      if (error) throw error;
      setMessages((data || []) as any);
    } catch (error) {
      console.error('Error fetching DESADV messages:', error);
      toast({
        title: "Fehler",
        description: "DESADV-Nachrichten konnten nicht geladen werden",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const linkToLot = async (messageId: string, newLotId: string) => {
    try {
      const { error } = await supabase
        .from('desadv_messages')
        .update({ eudr_lot_id: newLotId, processed: true, processed_at: new Date().toISOString() })
        .eq('id', messageId);

      if (error) throw error;

      toast({
        title: "Erfolgreich verknüpft",
        description: "DESADV wurde mit dem Lot verknüpft",
      });
      
      fetchDESADVMessages();
    } catch (error) {
      console.error('Error linking DESADV:', error);
      toast({
        title: "Fehler",
        description: "Verknüpfung fehlgeschlagen",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'received': return 'bg-blue-500';
      case 'in_transit': return 'bg-yellow-500';
      case 'delivered': return 'bg-green-500';
      case 'cancelled': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  if (loading) {
    return <div className="flex justify-center p-8">Laden...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          DESADV Lieferavisierungen
        </CardTitle>
        <CardDescription>
          Elektronische Versandmitteilungen aus Business Central
        </CardDescription>
      </CardHeader>
      <CardContent>
        {messages.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Keine DESADV-Nachrichten gefunden
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>DESADV Nr.</TableHead>
                <TableHead>Versanddatum</TableHead>
                <TableHead>Lieferant</TableHead>
                <TableHead>Empfänger</TableHead>
                <TableHead>Gewicht (kg)</TableHead>
                <TableHead>Pakete</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>EUDR-Link</TableHead>
                <TableHead>Aktionen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {messages.map((message) => (
                <TableRow key={message.id}>
                  <TableCell className="font-mono text-sm">
                    {message.despatch_advice_number}
                  </TableCell>
                  <TableCell>
                    {format(new Date(message.despatch_date), 'dd.MM.yyyy')}
                  </TableCell>
                  <TableCell>{message.supplier_name}</TableCell>
                  <TableCell>{message.consignee_name}</TableCell>
                  <TableCell>{message.gross_weight_kg?.toFixed(2) || '-'}</TableCell>
                  <TableCell>{message.number_of_packages || '-'}</TableCell>
                  <TableCell>
                    <Badge className={getStatusColor(message.status)}>
                      {message.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {message.eudr_lot_id ? (
                      <Badge variant="outline" className="gap-1">
                        <LinkIcon className="h-3 w-3" />
                        Verknüpft
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Nicht verknüpft</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedMessage(message)}
                        >
                          Details
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>DESADV Details</DialogTitle>
                          <DialogDescription>
                            {message.despatch_advice_number}
                          </DialogDescription>
                        </DialogHeader>
                        
                        <Tabs defaultValue="header" className="w-full">
                          <TabsList className="grid w-full grid-cols-3">
                            <TabsTrigger value="header">Header</TabsTrigger>
                            <TabsTrigger value="shipment">Versand</TabsTrigger>
                            <TabsTrigger value="items">Positionen</TabsTrigger>
                          </TabsList>
                          
                          <TabsContent value="header" className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="text-sm font-medium">BC Dokumentnummer</label>
                                <p className="text-sm text-muted-foreground">{message.bc_document_number}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium">DESADV Nummer</label>
                                <p className="text-sm text-muted-foreground">{message.despatch_advice_number}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium flex items-center gap-2">
                                  <Calendar className="h-4 w-4" />
                                  Versanddatum
                                </label>
                                <p className="text-sm text-muted-foreground">
                                  {format(new Date(message.despatch_date), 'dd.MM.yyyy')}
                                </p>
                              </div>
                              {message.delivery_date && (
                                <div>
                                  <label className="text-sm font-medium flex items-center gap-2">
                                    <Calendar className="h-4 w-4" />
                                    Lieferdatum
                                  </label>
                                  <p className="text-sm text-muted-foreground">
                                    {format(new Date(message.delivery_date), 'dd.MM.yyyy')}
                                  </p>
                                </div>
                              )}
                              <div>
                                <label className="text-sm font-medium">Lieferant</label>
                                <p className="text-sm text-muted-foreground">{message.supplier_name}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium">Empfänger</label>
                                <p className="text-sm text-muted-foreground">{message.consignee_name}</p>
                              </div>
                            </div>
                          </TabsContent>
                          
                          <TabsContent value="shipment" className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                              {message.carrier_name && (
                                <div>
                                  <label className="text-sm font-medium flex items-center gap-2">
                                    <Truck className="h-4 w-4" />
                                    Spediteur
                                  </label>
                                  <p className="text-sm text-muted-foreground">{message.carrier_name}</p>
                                </div>
                              )}
                              {message.tracking_number && (
                                <div>
                                  <label className="text-sm font-medium">Sendungsnummer</label>
                                  <p className="text-sm text-muted-foreground font-mono">{message.tracking_number}</p>
                                </div>
                              )}
                              {message.gross_weight_kg && (
                                <div>
                                  <label className="text-sm font-medium">Bruttogewicht</label>
                                  <p className="text-sm text-muted-foreground">{message.gross_weight_kg} kg</p>
                                </div>
                              )}
                              {message.number_of_packages && (
                                <div>
                                  <label className="text-sm font-medium flex items-center gap-2">
                                    <Package className="h-4 w-4" />
                                    Anzahl Pakete
                                  </label>
                                  <p className="text-sm text-muted-foreground">{message.number_of_packages}</p>
                                </div>
                              )}
                            </div>
                            
                            {message.notes && (
                              <div>
                                <label className="text-sm font-medium flex items-center gap-2">
                                  <FileText className="h-4 w-4" />
                                  Notizen
                                </label>
                                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{message.notes}</p>
                              </div>
                            )}
                          </TabsContent>
                          
                          <TabsContent value="items">
                            {message.line_items && Array.isArray(message.line_items) && message.line_items.length > 0 ? (
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Position</TableHead>
                                    <TableHead>Artikel</TableHead>
                                    <TableHead>Menge</TableHead>
                                    <TableHead>Einheit</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {message.line_items.map((item: any, index: number) => (
                                    <TableRow key={index}>
                                      <TableCell>{item.line_number || index + 1}</TableCell>
                                      <TableCell>{item.item_number || item.description}</TableCell>
                                      <TableCell>{item.quantity}</TableCell>
                                      <TableCell>{item.unit_of_measure || 'STK'}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            ) : (
                              <p className="text-muted-foreground text-center py-4">Keine Positionen vorhanden</p>
                            )}
                          </TabsContent>
                        </Tabs>
                      </DialogContent>
                    </Dialog>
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
