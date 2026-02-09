import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Truck, CheckCircle2, XCircle, RefreshCw, Package } from "lucide-react";

export default function BurspedConnection() {
  const { toast } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [config, setConfig] = useState({
    apiKey: "",
    customerId: "",
    apiEndpoint: "https://api.bursped.com/v1",
    defaultDepot: "",
  });

  const handleTestConnection = async () => {
    setIsTesting(true);
    // Simulate API call
    setTimeout(() => {
      setIsTesting(false);
      setIsConnected(true);
      toast({
        title: "Verbindung erfolgreich",
        description: "Die Verbindung zu Bursped wurde erfolgreich getestet.",
      });
    }, 2000);
  };

  const handleSaveConfig = () => {
    toast({
      title: "Konfiguration gespeichert",
      description: "Die Bursped Einstellungen wurden erfolgreich gespeichert.",
    });
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Truck className="h-8 w-8" />
            Bursped Transport Integration
          </h1>
          <p className="text-muted-foreground mt-2">
            Verbinden Sie Bursped für optimierte Transportlogistik und Sendungsverfolgung
          </p>
        </div>
        <Badge variant={isConnected ? "default" : "secondary"} className="h-8">
          {isConnected ? (
            <>
              <CheckCircle2 className="h-4 w-4 mr-1" />
              Verbunden
            </>
          ) : (
            <>
              <XCircle className="h-4 w-4 mr-1" />
              Nicht verbunden
            </>
          )}
        </Badge>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>API-Konfiguration</CardTitle>
            <CardDescription>
              Konfigurieren Sie die Verbindung zur Bursped API
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="customerId">Kunden-ID</Label>
              <Input
                id="customerId"
                placeholder="BURSP-12345"
                value={config.customerId}
                onChange={(e) => setConfig({ ...config, customerId: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apiKey">API-Schlüssel</Label>
              <Input
                id="apiKey"
                type="password"
                placeholder="••••••••••••••••••••••••••••••••"
                value={config.apiKey}
                onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apiEndpoint">API-Endpunkt</Label>
              <Input
                id="apiEndpoint"
                placeholder="https://api.bursped.com/v1"
                value={config.apiEndpoint}
                onChange={(e) => setConfig({ ...config, apiEndpoint: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="defaultDepot">Standard-Depot</Label>
              <Input
                id="defaultDepot"
                placeholder="Hamburg"
                value={config.defaultDepot}
                onChange={(e) => setConfig({ ...config, defaultDepot: e.target.value })}
              />
            </div>
            <div className="flex gap-2 pt-4">
              <Button onClick={handleTestConnection} disabled={isTesting} className="flex-1">
                {isTesting ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Teste...
                  </>
                ) : (
                  "Verbindung testen"
                )}
              </Button>
              <Button onClick={handleSaveConfig} variant="secondary" className="flex-1">
                Speichern
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Transport-Services</CardTitle>
            <CardDescription>
              Verfügbare Transportdienste und Features
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Sendungsverfolgung</p>
                  <p className="text-sm text-muted-foreground">Echtzeit-Tracking aller Sendungen</p>
                </div>
                <Badge>Aktiv</Badge>
              </div>
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Automatische Abholung</p>
                  <p className="text-sm text-muted-foreground">Abholaufträge automatisch erstellen</p>
                </div>
                <Badge>Aktiv</Badge>
              </div>
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Versandlabels</p>
                  <p className="text-sm text-muted-foreground">Labels direkt generieren</p>
                </div>
                <Badge>Aktiv</Badge>
              </div>
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div>
                  <p className="font-medium">Frachtkosten-Kalkulation</p>
                  <p className="text-sm text-muted-foreground">Automatische Preisberechnung</p>
                </div>
                <Badge variant="secondary">Inaktiv</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Aktuelle Sendungen</CardTitle>
          <CardDescription>Übersicht der laufenden Transporte</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              {
                trackingId: "BURSP-2024-001234",
                destination: "Berlin",
                status: "In Transit",
                eta: "Morgen, 10:00",
                weight: "450 kg",
              },
              {
                trackingId: "BURSP-2024-001235",
                destination: "München",
                status: "In Depot",
                eta: "Heute, 16:00",
                weight: "320 kg",
              },
              {
                trackingId: "BURSP-2024-001236",
                destination: "Frankfurt",
                status: "Zugestellt",
                eta: "Gestern",
                weight: "280 kg",
              },
              {
                trackingId: "BURSP-2024-001237",
                destination: "Köln",
                status: "Verspätet",
                eta: "Unbekannt",
                weight: "560 kg",
              },
            ].map((shipment, idx) => (
              <div key={idx} className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors">
                <div className="flex items-center gap-4">
                  <Package className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <p className="font-medium">{shipment.trackingId}</p>
                    <p className="text-sm text-muted-foreground">{shipment.destination}</p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-sm font-medium">{shipment.weight}</p>
                    <p className="text-sm text-muted-foreground">{shipment.eta}</p>
                  </div>
                  <Badge
                    variant={
                      shipment.status === "Zugestellt"
                        ? "default"
                        : shipment.status === "Verspätet"
                        ? "destructive"
                        : "secondary"
                    }
                  >
                    {shipment.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Sendungen heute</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">12</p>
            <p className="text-sm text-muted-foreground mt-2">+3 seit gestern</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>In Transit</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">8</p>
            <p className="text-sm text-muted-foreground mt-2">Durchschnitt: 6/Tag</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Durchschnittliche Lieferzeit</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-bold">2.4</p>
            <p className="text-sm text-muted-foreground mt-2">Tage</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
