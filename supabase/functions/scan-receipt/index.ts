import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ScanRequest {
  imageBase64: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64 }: ScanRequest = await req.json();
    
    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: "Kein Bild übermittelt" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Validate base64 size (max 5MB encoded, ~1.37x actual file size)
    const maxSize = 5 * 1024 * 1024 * 1.37;
    if (imageBase64.length > maxSize) {
      console.warn(`Image too large: ${imageBase64.length} bytes`);
      return new Response(
        JSON.stringify({ error: "Bild ist zu groß. Maximum 5MB." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Validate image format
    const validFormats = ['data:image/jpeg', 'data:image/png', 'data:image/jpg', 'data:image/webp'];
    if (!validFormats.some(f => imageBase64.startsWith(f))) {
      console.warn(`Invalid image format`);
      return new Response(
        JSON.stringify({ error: "Ungültiges Bildformat. Nur JPEG, PNG oder WebP erlaubt." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY ist nicht konfiguriert");
    }

    console.log("Analysiere Beleg mit AI...");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `Du bist ein Experte für die Analyse von Quittungen und Belegen. 
            Extrahiere folgende Informationen aus dem Bild:
            - vendor (Händlername/Geschäft)
            - amount (Gesamtbetrag als Zahl, nur die Zahl ohne Währung)
            - date (Datum im Format YYYY-MM-DD)
            - category (eine von: transport, accommodation, meals, other)
            
            Antworte NUR mit einem JSON-Objekt in diesem Format:
            {"vendor": "...", "amount": 0.00, "date": "YYYY-MM-DD", "category": "..."}
            
            Wenn Informationen fehlen, verwende null für Strings und 0 für amount.`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analysiere bitte diese Quittung und extrahiere die Daten:",
              },
              {
                type: "image_url",
                image_url: {
                  url: imageBase64,
                },
              },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_receipt_data",
              description: "Extrahiert strukturierte Daten aus einer Quittung",
              parameters: {
                type: "object",
                properties: {
                  vendor: {
                    type: "string",
                    description: "Name des Händlers oder Geschäfts",
                  },
                  amount: {
                    type: "number",
                    description: "Gesamtbetrag als Zahl (ohne Währungssymbol)",
                  },
                  date: {
                    type: "string",
                    description: "Datum im Format YYYY-MM-DD",
                  },
                  category: {
                    type: "string",
                    enum: ["transport", "accommodation", "meals", "other"],
                    description: "Kategorie der Ausgabe",
                  },
                },
                required: ["vendor", "amount", "date", "category"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "extract_receipt_data" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Ratenlimit erreicht. Bitte später versuchen." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Guthaben aufgebraucht. Bitte Guthaben aufladen." }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      const errorText = await response.text();
      console.error("AI Gateway Fehler:", response.status, errorText);
      throw new Error("AI Gateway Fehler");
    }

    const result = await response.json();
    console.log("AI Antwort erhalten:", JSON.stringify(result));

    // Extrahiere die Tool-Call-Ergebnisse
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) {
      throw new Error("Keine strukturierte Antwort vom AI-Modell erhalten");
    }

    const extractedData = JSON.parse(toolCall.function.arguments);
    console.log("Extrahierte Daten:", extractedData);

    return new Response(
      JSON.stringify({
        success: true,
        data: extractedData,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Fehler beim Scannen:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Unbekannter Fehler" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
};

serve(handler);
