import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Authenticate user
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { query, configId } = await req.json();

    // Get available endpoints
    const { data: endpoints } = await supabase
      .from('bc_api_endpoints')
      .select('*')
      .eq('config_id', configId)
      .eq('is_active', true);

    const endpointsContext = endpoints?.map(e => ({
      name: e.endpoint_name,
      entitySet: e.entity_set,
      description: e.description,
      tableName: e.table_name,
    })) || [];

    // Use AI to convert natural language to OData query
    const systemPrompt = `You are an expert at converting natural language queries to OData v4 API calls for Business Central.
    
Available endpoints:
${JSON.stringify(endpointsContext, null, 2)}

Your task is to convert the user's natural language query into a structured OData API request.

IMPORTANT: Return ONLY valid JSON with this exact structure:
{
  "entitySet": "string (the endpoint to query)",
  "method": "GET" | "POST" | "PATCH" | "DELETE",
  "filter": "string (OData $filter parameter, optional)",
  "select": "string (OData $select parameter, optional)",
  "expand": "string (OData $expand parameter, optional)",
  "top": number (OData $top parameter, optional),
  "body": {} (for POST/PATCH requests, optional),
  "explanation": "string (explain what the query does)"
}

Examples:
- "Show me all customers" -> {"entitySet": "Customer", "method": "GET"}
- "Get the top 10 items" -> {"entitySet": "Item", "method": "GET", "top": 10}
- "Find customers in Berlin" -> {"entitySet": "Customer", "method": "GET", "filter": "City eq 'Berlin'"}`;

    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: query },
        ],
        temperature: 0.1,
      }),
    });

    if (!aiResponse.ok) {
      const error = await aiResponse.text();
      throw new Error(`AI API error: ${error}`);
    }

    const aiResult = await aiResponse.json();
    const aiContent = aiResult.choices[0].message.content;

    // Parse AI response (remove markdown code blocks if present)
    let odataQuery;
    try {
      const jsonMatch = aiContent.match(/```json\s*([\s\S]*?)\s*```/) || 
                       aiContent.match(/```\s*([\s\S]*?)\s*```/);
      const jsonStr = jsonMatch ? jsonMatch[1] : aiContent;
      odataQuery = JSON.parse(jsonStr.trim());
    } catch (parseError) {
      console.error('Failed to parse AI response:', aiContent);
      throw new Error('Failed to parse AI response as JSON');
    }

    // Execute the OData query via the proxy
    const proxyResponse = await fetch(`${supabaseUrl}/functions/v1/bc-odata-proxy`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        configId,
        ...odataQuery,
      }),
    });

    const proxyResult = await proxyResponse.json();

    if (!proxyResponse.ok) {
      return new Response(JSON.stringify({
        error: 'Query execution failed',
        details: proxyResult,
        query: odataQuery,
      }), {
        status: proxyResponse.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      query: odataQuery,
      result: proxyResult,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('AI query error:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
