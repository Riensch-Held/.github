import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  z,
  readValidatedJson,
  HttpError,
  getBearerToken,
} from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CustomerVatRequestSchema = z
  .object({
    customer_name: z.string().trim().min(1).max(200).optional(),
    customer_email: z.string().trim().email().max(255).optional(),
    order_ids: z.array(z.string().uuid()).max(50).optional(),
  })
  .refine((v) => !!v.customer_name || !!v.customer_email || (v.order_ids?.length ?? 0) > 0, {
    message: "Provide customer_name, customer_email, or order_ids",
  });

function escapeODataString(value: string): string {
  // OData string escaping: single quote is escaped by doubling it
  return value.replace(/'/g, "''");
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const executionId = crypto.randomUUID().slice(0, 8);
  console.log(`[${executionId}] BC Customer VAT Lookup started`);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify authentication
    const token = getBearerToken(req);
    if (!token) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await readValidatedJson(req, CustomerVatRequestSchema);
    console.log(`[${executionId}] Request received`, {
      hasName: !!body.customer_name,
      hasEmail: !!body.customer_email,
      orderIdsCount: body.order_ids?.length || 0,
    });

    // Get BC configuration
    const { data: bcConfig, error: configError } = await supabase
      .from('bc_connection_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (configError || !bcConfig) {
      return new Response(JSON.stringify({ 
        error: 'BC configuration not found',
        hint: 'Please configure Business Central connection first'
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Build BC API URL for customers
    const bcClientSecret = Deno.env.get('BC_CLIENT_SECRET');
    if (!bcClientSecret || !bcConfig.client_id) {
      // Return mock data for meeting preparation (no BC connection yet)
      console.log(`[${executionId}] BC credentials not configured, returning Shopify data approach`);
      
      // Alternative: Get VAT from Shopify customer metafields or tax_exemptions
      const shopifyApproach = {
        status: 'pending_bc_config',
        message: 'BC API nicht konfiguriert - Alternative Lösung via Shopify:',
        shopify_solution: {
          step1: 'Shopify Admin API: GET /customers.json mit tax_exemptions',
          step2: 'Oder: Kunden-Metafield "vat_number" in Shopify pflegen',
          step3: 'Bei Order-Sync: Customer-Daten mit USt-ID mitlesen',
          api_example: 'GET /admin/api/2024-01/customers/{id}.json?fields=id,email,tax_exempt,tax_exemptions'
        },
        bc_solution_when_ready: {
          endpoint: `https://api.businesscentral.dynamics.com/v2.0/${bcConfig.tenant_id}/${bcConfig.environment}/api/v2.0/companies(${bcConfig.company_id})/customers`,
          filter: '$filter=displayName eq \'{customerName}\'',
          select: '$select=id,displayName,taxRegistrationNumber,vatRegistrationNo',
          note: 'BC Kunden haben Feld "taxRegistrationNumber" für USt-ID'
        },
        copilot_topic_example: {
          user_prompt: 'Hole USt-ID für alle Kunden im Export',
          flow: [
            '1. Order-Liste aus Shopify/Supabase laden',
            '2. Für jeden Kunden: BC API Customer lookup',
            '3. taxRegistrationNumber (USt-ID) extrahieren',
            '4. Export-CSV mit neuer Spalte generieren'
          ]
        }
      };

      return new Response(JSON.stringify(shopifyApproach), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get OAuth token for BC
    const tokenUrl = `https://login.microsoftonline.com/${bcConfig.tenant_id}/oauth2/v2.0/token`;
    const tokenResponse = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: bcConfig.client_id,
        client_secret: bcClientSecret,
        scope: 'https://api.businesscentral.dynamics.com/.default',
        grant_type: 'client_credentials',
      }),
    });

    if (!tokenResponse.ok) {
      const tokenError = await tokenResponse.text();
      console.error(`[${executionId}] Token error:`, tokenError);
      return new Response(JSON.stringify({ error: 'BC authentication failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // Query BC customers API
    let bcUrl = `https://api.businesscentral.dynamics.com/v2.0/${bcConfig.tenant_id}/${bcConfig.environment}/api/v2.0/companies(${bcConfig.company_id})/customers`;
    bcUrl += '?$select=id,displayName,email,taxRegistrationNumber,vatRegistrationNo';

    if (body.customer_name) {
      const name = escapeODataString(body.customer_name);
      bcUrl += `&$filter=contains(displayName,'${name}')`;
    } else if (body.customer_email) {
      const email = escapeODataString(body.customer_email);
      bcUrl += `&$filter=email eq '${email}'`;
    }

    console.log(`[${executionId}] BC API call:`, bcUrl);

    const bcResponse = await fetch(bcUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Accept': 'application/json',
      },
    });

    if (!bcResponse.ok) {
      const bcError = await bcResponse.text();
      console.error(`[${executionId}] BC API error:`, bcError);
      return new Response(JSON.stringify({ error: 'BC API request failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const bcData = await bcResponse.json();
    const customers = bcData.value || [];

    // Map to simplified response with VAT IDs
    const vatData = customers.map((c: any) => ({
      id: c.id,
      displayName: c.displayName,
      email: c.email,
      vatId: c.taxRegistrationNumber || c.vatRegistrationNo || null,
    }));

    console.log(`[${executionId}] Found ${vatData.length} customers with VAT data`);

    return new Response(JSON.stringify({
      success: true,
      customers: vatData,
      count: vatData.length,
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    if (error instanceof HttpError) {
      return new Response(JSON.stringify({ error: error.message, details: error.details }), {
        status: error.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.error(`[${executionId}] Error:`, error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
