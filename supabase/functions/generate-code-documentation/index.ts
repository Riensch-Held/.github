import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DocRequest {
  action: "generate" | "list" | "get" | "search";
  filePath?: string;
  fileContent?: string;
  fileType?: string;
  query?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify user
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body: DocRequest = await req.json();
    const { action, filePath, fileContent, fileType, query } = body;

    console.log(`[Code Docs] Action: ${action}, File: ${filePath || "N/A"}`);

    let result: Record<string, unknown> = {};

    switch (action) {
      case "generate": {
        if (!filePath || !fileContent || !fileType) {
          throw new Error("filePath, fileContent, and fileType required");
        }

        const systemPrompt = `You are a senior software architect and technical documentation expert. 
Generate comprehensive documentation for code files.

Your documentation must include:
1. **Summary**: A brief 2-3 sentence overview of the file's purpose
2. **Key Functions/Components**: List and describe each major function or component
3. **Dependencies**: External packages and internal imports used
4. **Data Flow**: How data moves through this file
5. **Security Considerations**: Any security-relevant patterns or concerns
6. **Usage Examples**: Brief code snippets showing how to use key exports
7. **Architecture Notes**: How this fits into the overall system

Format your response as a structured markdown document.`;

        const userPrompt = `Generate documentation for this ${fileType} file:

File Path: ${filePath}

\`\`\`${fileType}
${fileContent}
\`\`\`

Provide comprehensive technical documentation.`;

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
              { role: "user", content: userPrompt },
            ],
            tools: [{
              type: "function",
              function: {
                name: "create_documentation",
                description: "Create structured documentation for a code file",
                parameters: {
                  type: "object",
                  properties: {
                    summary: { type: "string", description: "Brief overview of the file" },
                    documentation: { type: "string", description: "Full markdown documentation" },
                    key_functions: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          name: { type: "string" },
                          description: { type: "string" },
                          params: { type: "array", items: { type: "string" } },
                          returns: { type: "string" },
                        },
                      },
                    },
                    dependencies: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          name: { type: "string" },
                          type: { type: "string", enum: ["external", "internal"] },
                          purpose: { type: "string" },
                        },
                      },
                    },
                    security_notes: { type: "array", items: { type: "string" } },
                  },
                  required: ["summary", "documentation", "key_functions", "dependencies"],
                },
              },
            }],
            tool_choice: { type: "function", function: { name: "create_documentation" } },
          }),
        });

        if (!aiResponse.ok) {
          const errorText = await aiResponse.text();
          console.error("AI Gateway error:", aiResponse.status, errorText);
          throw new Error(`AI Gateway error: ${aiResponse.status}`);
        }

        const aiData = await aiResponse.json();
        const toolCall = aiData.choices[0]?.message?.tool_calls?.[0];

        if (!toolCall) {
          throw new Error("No documentation generated");
        }

        const docData = JSON.parse(toolCall.function.arguments);

        // Check for existing documentation
        const { data: existing } = await supabase
          .from("code_documentation")
          .select("version")
          .eq("file_path", filePath)
          .order("version", { ascending: false })
          .limit(1)
          .single();

        const newVersion = (existing?.version || 0) + 1;

        // Store documentation
        const { data: savedDoc, error: saveError } = await supabase
          .from("code_documentation")
          .insert({
            file_path: filePath,
            file_type: fileType,
            documentation: docData.documentation,
            summary: docData.summary,
            key_functions: docData.key_functions,
            dependencies: docData.dependencies,
            ai_model: "google/gemini-2.5-flash",
            generated_by: user.id,
            version: newVersion,
          })
          .select()
          .single();

        if (saveError) throw saveError;

        result = {
          success: true,
          documentation: savedDoc,
          security_notes: docData.security_notes || [],
        };
        break;
      }

      case "list": {
        const { data: docs, error } = await supabase
          .from("code_documentation")
          .select("id, file_path, file_type, summary, version, generated_at")
          .order("generated_at", { ascending: false });

        if (error) throw error;

        // Group by file_path and get latest version
        const latestDocs = Object.values(
          (docs || []).reduce((acc, doc) => {
            if (!acc[doc.file_path] || acc[doc.file_path].version < doc.version) {
              acc[doc.file_path] = doc;
            }
            return acc;
          }, {} as Record<string, typeof docs[0]>)
        );

        result = { documents: latestDocs };
        break;
      }

      case "get": {
        if (!filePath) {
          throw new Error("filePath required");
        }

        const { data: doc, error } = await supabase
          .from("code_documentation")
          .select("*")
          .eq("file_path", filePath)
          .order("version", { ascending: false })
          .limit(1)
          .single();

        if (error) throw error;

        result = { documentation: doc };
        break;
      }

      case "search": {
        if (!query) {
          throw new Error("query required for search");
        }

        // Search in documentation content
        const { data: docs, error } = await supabase
          .from("code_documentation")
          .select("*")
          .or(`documentation.ilike.%${query}%,summary.ilike.%${query}%,file_path.ilike.%${query}%`)
          .order("generated_at", { ascending: false })
          .limit(20);

        if (error) throw error;

        result = { results: docs };
        break;
      }

      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[Code Docs] Error:", error);
    return new Response(
      JSON.stringify({ error: "Processing failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
