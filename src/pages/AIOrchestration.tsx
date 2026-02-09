import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Send, Bot, CheckCircle, XCircle, Clock, Database, ArrowLeft } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Message {
  id: string;
  type: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  status?: "pending" | "success" | "error";
  bcOperation?: {
    action: string;
    entity: string;
    details: any;
  };
}

const AIOrchestration = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      type: "system",
      content: "Willkommen beim KI-gesteuerten Business Central Orchestrator. Geben Sie Befehle in natürlicher Sprache ein, z.B. 'Ändere den Preis für Artikel 1001 auf 25 €' oder 'Zeige alle offenen Bestellungen'.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke("bc-ai-orchestrator", {
        body: { command: input },
      });

      if (error) throw error;

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: data.response,
        timestamp: new Date(),
        status: data.status,
        bcOperation: data.bcOperation,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      if (data.status === "success") {
        toast({
          title: "Operation erfolgreich",
          description: "Die Aktion wurde in Business Central ausgeführt.",
        });
      }
    } catch (error: any) {
      console.error("AI Orchestration error:", error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: "assistant",
        content: `Fehler: ${error.message || "Ein unerwarteter Fehler ist aufgetreten."}`,
        timestamp: new Date(),
        status: "error",
      };
      setMessages((prev) => [...prev, errorMessage]);
      
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case "success":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "error":
        return <XCircle className="h-4 w-4 text-red-500" />;
      case "pending":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="w-full max-w-full overflow-hidden">
      <div className="mb-6">
        <div className="flex items-center gap-4 mb-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/admin")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">KI-Orchestrierung für Business Central</h1>
            <p className="text-sm text-muted-foreground">
              Generative KI + Classic API Integration mit intelligenter Orchestrierung
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-6">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Bot className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm font-medium">KI-Agent</p>
              <p className="text-xs text-muted-foreground">Generative Interpretation</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Database className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm font-medium">BC API</p>
              <p className="text-xs text-muted-foreground">OData v4 REST</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm font-medium">Orchestrierung</p>
              <p className="text-xs text-muted-foreground">Workflow-Engine</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mb-6 w-full">
        <ScrollArea className="h-[400px] sm:h-[500px] p-4 sm:p-6">
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.type === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg p-4 ${
                    message.type === "user"
                      ? "bg-primary text-primary-foreground"
                      : message.type === "system"
                      ? "bg-muted"
                      : "bg-secondary"
                  }`}
                >
                  <div className="flex items-start gap-2 mb-2">
                    {message.type === "assistant" && <Bot className="h-5 w-5 mt-0.5" />}
                    <div className="flex-1">
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                      {message.bcOperation && (
                        <div className="mt-3 p-3 bg-background/50 rounded border">
                          <p className="text-xs font-semibold mb-2">BC-Operation:</p>
                          <div className="space-y-1">
                            <p className="text-xs">
                              <span className="font-medium">Aktion:</span>{" "}
                              {message.bcOperation.action}
                            </p>
                            <p className="text-xs">
                              <span className="font-medium">Entität:</span>{" "}
                              {message.bcOperation.entity}
                            </p>
                            {message.bcOperation.details && (
                              <p className="text-xs">
                                <span className="font-medium">Details:</span>{" "}
                                {JSON.stringify(message.bcOperation.details, null, 2)}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    {message.status && getStatusIcon(message.status)}
                  </div>
                  <p className="text-xs opacity-70">
                    {message.timestamp.toLocaleTimeString("de-DE")}
                  </p>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-secondary rounded-lg p-4">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <p className="text-sm">Verarbeite Anfrage...</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </Card>

      <Card className="p-4 sm:p-6 w-full">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Geben Sie einen Befehl in natürlicher Sprache ein..."
            className="min-h-[80px] sm:min-h-[100px] w-full resize-none"
            disabled={isLoading}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <p className="text-xs text-muted-foreground">
              Beispiele: "Zeige Artikel 1001" • "Ändere Preis von 1001 auf 25€" • "Liste alle offenen Bestellungen"
            </p>
            <Button type="submit" disabled={isLoading || !input.trim()} className="w-full sm:w-auto">
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verarbeite...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Senden
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default AIOrchestration;
