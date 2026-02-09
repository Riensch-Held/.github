import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BCOperation {
  action: "get" | "update" | "create" | "delete" | "list";
  entity: "items" | "customers" | "orders" | "invoices";
  id?: string;
  data?: Record<string, any>;
  filter?: string;
}

// Validate AI-generated OData filter to prevent injection attacks
function validateODataFilter(filter: string): { valid: boolean; reason?: string } {
  const MAX_FILTER_LENGTH = 500;
  const MAX_DEPTH = 5;
  
  // Check length
  if (filter.length > MAX_FILTER_LENGTH) {
    return { valid: false, reason: `Filter too long (max ${MAX_FILTER_LENGTH} chars)` };
  }
  
  // Allowed OData operators and keywords
  const allowedPattern = /^[a-zA-Z0-9äöüÄÖÜß_\s()'"\-,.\/:@=<>]+$/;
  if (!allowedPattern.test(filter)) {
    return { valid: false, reason: "Filter contains disallowed characters" };
  }
  
  // Check for balanced parentheses and reasonable depth
  let depth = 0;
  let maxDepthReached = 0;
  for (const char of filter) {
    if (char === "(") {
      depth++;
      maxDepthReached = Math.max(maxDepthReached, depth);
    } else if (char === ")") {
      depth--;
    }
    if (depth < 0) {
      return { valid: false, reason: "Unbalanced parentheses" };
    }
  }
  if (depth !== 0) {
    return { valid: false, reason: "Unbalanced parentheses" };
  }
  if (maxDepthReached > MAX_DEPTH) {
    return { valid: false, reason: `Filter too complex (max depth ${MAX_DEPTH})` };
  }
  
  // Block dangerous patterns
  const dangerousPatterns = [
    /;/,                           // Command injection
    /--/,                          // SQL comment
    /\/\*/,                        // Block comment
    /\bexec\b/i,                   // Execute commands
    /\bdrop\b/i,                   // Drop statements
    /\bdelete\b/i,                 // Delete without context
    /\bunion\b/i,                  // Union injection
    /\binsert\b/i,                 // Insert injection
    /\bupdate\b.*\bset\b/i,        // Update injection
  ];
  
  for (const pattern of dangerousPatterns) {
    if (pattern.test(filter)) {
      return { valid: false, reason: "Filter contains potentially dangerous pattern" };
    }
  }
  
  return { valid: true };
}

// Escape special characters in OData string values
function escapeODataValue(value: string): string {
  return value.replace(/'/g, "''");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { command } = await req.json();
    console.log("Received command:", command);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const BC_CLIENT_SECRET = Deno.env.get("BC_CLIENT_SECRET");

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    // Get BC configuration
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const { data: bcConfig, error: configError } = await supabase
      .from("bc_connection_config")
      .select("*")
      .eq("is_active", true)
      .single();

    if (configError || !bcConfig) {
      return new Response(
        JSON.stringify({
          response: "Business Central ist nicht konfiguriert. Bitte gehen Sie zu Admin → D365 Connection und konfigurieren Sie Tenant ID, Client ID und Company ID.",
          status: "warning",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate required BC config fields
    if (!bcConfig.tenant_id || !bcConfig.client_id || !bcConfig.company_id) {
      return new Response(
        JSON.stringify({
          response: `BC-Konfiguration unvollständig:\n${!bcConfig.tenant_id ? '• Tenant ID fehlt\n' : ''}${!bcConfig.client_id ? '• Client ID fehlt\n' : ''}${!bcConfig.company_id ? '• Company ID fehlt\n' : ''}\nBitte vervollständigen Sie die Konfiguration unter Admin → D365 Connection.`,
          status: "warning",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Step 1: Use AI to interpret the natural language command
    const systemPrompt = `Du bist der Lovable KI-Hauptagent für die hier gebaute Anwendung und orchestrierst Business Central. 
Interpretiere Benutzerbefehle und konvertiere sie in strukturierte BC-API-Operationen.

Verfügbare Entitäten: items (Artikel), customers (Kunden), orders (Bestellungen), invoices (Rechnungen)
Verfügbare Aktionen: get (einzelnen Datensatz abrufen), list (mehrere Datensätze auflisten), update (ändern), create (erstellen), delete (löschen)

Antworte IMMER mit einem JSON-Objekt in folgendem Format:
{
  "action": "get|list|update|create|delete",
  "entity": "items|customers|orders|invoices",
  "id": "optional: Artikel-/Kundennummer",
  "data": { "field": "value" },
  "filter": "optional: OData filter",
  "explanation": "Kurze Erklärung der Aktion"
}

Beispiele:
- "Zeige Artikel 1001" -> {"action": "get", "entity": "items", "id": "1001", "explanation": "Artikel 1001 abrufen"}
- "Ändere Preis von 1001 auf 25" -> {"action": "update", "entity": "items", "id": "1001", "data": {"unitPrice": 25}, "explanation": "Preis von Artikel 1001 auf 25€ ändern"}
- "Liste alle Artikel" -> {"action": "list", "entity": "items", "explanation": "Alle Artikel auflisten"}`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: command },
        ],
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        throw new Error("Ratelimit überschritten. Bitte versuchen Sie es später erneut.");
      }
      if (aiResponse.status === 402) {
        throw new Error("Zahlungsinformationen erforderlich. Bitte Credits aufladen.");
      }
      throw new Error(`AI-Fehler: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const aiMessage = aiData.choices?.[0]?.message?.content;
    console.log("AI interpretation:", aiMessage);

    if (!aiMessage) {
      throw new Error("Keine KI-Antwort erhalten");
    }

    // Extract JSON from AI response
    let bcOperation: BCOperation & { explanation?: string };
    try {
      const jsonMatch = aiMessage.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        // AI couldn't map command to BC operation - return helpful message
        return new Response(
          JSON.stringify({
            response: `Diese Anfrage kann nicht direkt in eine BC-API-Operation übersetzt werden.\n\nKI-Antwort: ${aiMessage}\n\nVerfügbare Befehle:\n- "Zeige Artikel [Nr]"\n- "Liste alle Artikel/Kunden/Bestellungen"\n- "Ändere Preis von [Artikel] auf [Wert]"`,
            status: "info",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      bcOperation = JSON.parse(jsonMatch[0]);
    } catch (e) {
      console.error("JSON parse error:", e, "AI message:", aiMessage);
      return new Response(
        JSON.stringify({
          response: `Die Anfrage konnte nicht verarbeitet werden.\n\nKI-Interpretation: ${aiMessage?.substring(0, 300) || "Keine"}`,
          status: "info",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Step 2: Validate permissions and operation
    console.log("BC Operation:", bcOperation);

    // Step 3: Get BC access token
    const tokenResponse = await fetch(
      `https://login.microsoftonline.com/${bcConfig.tenant_id}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: bcConfig.client_id,
          client_secret: BC_CLIENT_SECRET!,
          scope: "https://api.businesscentral.dynamics.com/.default",
          grant_type: "client_credentials",
        }),
      }
    );

    if (!tokenResponse.ok) {
      throw new Error("BC-Authentifizierung fehlgeschlagen");
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // Step 4: Execute BC API operation
    const baseUrl = `https://api.businesscentral.dynamics.com/v2.0/${bcConfig.tenant_id}/${bcConfig.environment}/ODataV4/Company('${encodeURIComponent(bcConfig.company_id)}')`;
    
    let bcApiUrl: string;
    let method: string;
    let body: any = null;

    // Map entity to BC API endpoint
    const entityMap: Record<string, string> = {
      items: "items",
      customers: "customers",
      orders: "salesOrders",
      invoices: "salesInvoices",
    };

    const endpoint = entityMap[bcOperation.entity];
    if (!endpoint) {
      throw new Error(`Unbekannte Entität: ${bcOperation.entity}`);
    }

    switch (bcOperation.action) {
      case "get":
        method = "GET";
        bcApiUrl = `${baseUrl}/${endpoint}('${bcOperation.id}')`;
        break;
      case "list":
        method = "GET";
        bcApiUrl = `${baseUrl}/${endpoint}`;
        if (bcOperation.filter) {
          // Validate AI-generated filter before use
          const filterValidation = validateODataFilter(bcOperation.filter);
          if (!filterValidation.valid) {
            console.warn("Invalid OData filter rejected:", bcOperation.filter, filterValidation.reason);
            throw new Error(`Ungültiger Filter: ${filterValidation.reason}`);
          }
          // Log filter for audit purposes
          console.log("AI-generated filter (validated):", bcOperation.filter);
          bcApiUrl += `?$filter=${encodeURIComponent(bcOperation.filter)}`;
        }
        break;
      case "update":
        method = "PATCH";
        bcApiUrl = `${baseUrl}/${endpoint}('${bcOperation.id}')`;
        body = bcOperation.data;
        break;
      case "create":
        method = "POST";
        bcApiUrl = `${baseUrl}/${endpoint}`;
        body = bcOperation.data;
        break;
      case "delete":
        method = "DELETE";
        bcApiUrl = `${baseUrl}/${endpoint}('${bcOperation.id}')`;
        break;
      default:
        throw new Error(`Unbekannte Aktion: ${bcOperation.action}`);
    }

    console.log("BC API Request:", { method, url: bcApiUrl, body });

    const bcResponse = await fetch(bcApiUrl, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : null,
    });

    let bcData = null;
    const responseText = await bcResponse.text();
    
    if (responseText) {
      try {
        bcData = JSON.parse(responseText);
      } catch (e) {
        console.log("BC Response (not JSON):", responseText);
      }
    }

    if (!bcResponse.ok) {
      throw new Error(`BC API-Fehler: ${bcResponse.status} - ${responseText}`);
    }

    // Step 5: Log the operation
    const authHeader = req.headers.get("authorization");
    let userId = null;
    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const anonClient = createClient(SUPABASE_URL!, Deno.env.get("SUPABASE_ANON_KEY")!);
      const { data: { user } } = await anonClient.auth.getUser(token);
      userId = user?.id;
    }

    await supabase.from("bc_sync_logs").insert({
      entity_type: bcOperation.entity,
      sync_type: "ai_orchestrated",
      status: "completed",
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      records_synced: bcData ? 1 : 0,
      triggered_by: userId,
      sync_details: {
        command,
        operation: bcOperation,
        response: bcData,
      },
    });

    // Step 6: Format response
    let responseMessage = bcOperation.explanation || "Operation erfolgreich ausgeführt.";
    
    if (bcData) {
      if (bcOperation.action === "list" && bcData.value) {
        responseMessage += `\n\n${bcData.value.length} Datensätze gefunden.`;
      } else if (bcOperation.action === "get" || bcOperation.action === "update") {
        responseMessage += "\n\nDaten:\n" + JSON.stringify(bcData, null, 2).substring(0, 500);
      }
    }

    return new Response(
      JSON.stringify({
        response: responseMessage,
        status: "success",
        bcOperation: {
          action: bcOperation.action,
          entity: bcOperation.entity,
          details: bcData,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("AI Orchestration error:", error);
    return new Response(
      JSON.stringify({
        response: error.message || "Ein Fehler ist aufgetreten.",
        status: "error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
