import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.7';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Logging helper for persistent logs
async function logToDatabase(
  supabase: any,
  functionName: string,
  level: 'debug' | 'info' | 'warn' | 'error',
  message: string,
  context?: Record<string, any>,
  executionId?: string,
  durationMs?: number,
  userId?: string
) {
  try {
    await supabase.rpc('insert_edge_function_log', {
      p_function_name: functionName,
      p_log_level: level,
      p_message: message,
      p_context: context || null,
      p_execution_id: executionId || null,
      p_duration_ms: durationMs || null,
      p_user_id: userId || null,
    });
  } catch (error) {
    console.error('Failed to write log to database:', error);
  }
}

// Input validation schema
const odataRequestSchema = z.object({
  configId: z.string().uuid('Invalid configuration ID'),
  method: z.enum(['GET', 'POST', 'PATCH', 'DELETE']),
  entitySet: z.string()
    .min(1, 'Entity set is required')
    .max(100, 'Entity set too long')
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, 'Invalid entity set name'),
  filter: z.string().max(1000, 'Filter too long').optional(),
  select: z.string().max(500, 'Select too long').optional(),
  expand: z.string().max(500, 'Expand too long').optional(),
  top: z.number().int().min(1).max(1000).optional(),
  skip: z.number().int().min(0).optional(),
  entityId: z.string().max(100).optional(),
  body: z.any().optional(),
});

interface ODataRequest {
  configId: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  entitySet: string;
  filter?: string;
  select?: string;
  expand?: string;
  top?: number;
  skip?: number;
  body?: any;
  entityId?: string;
}

Deno.serve(async (req) => {
  const executionId = crypto.randomUUID();
  const startTime = Date.now();
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const bcPassword = Deno.env.get('BC_ONPREM_PASSWORD')!;

    // Authenticate user
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      await logToDatabase(supabase, 'bc-odata-proxy', 'warn', 'Unauthorized access attempt', { authError }, executionId);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const rawBody = await req.json();
    
    // Validate input
    const validationResult = odataRequestSchema.safeParse(rawBody);
    if (!validationResult.success) {
      await logToDatabase(supabase, 'bc-odata-proxy', 'warn', 'Validation error', { errors: validationResult.error.errors }, executionId, undefined, user.id);
      return new Response(JSON.stringify({ 
        error: 'Invalid request parameters',
        details: validationResult.error.errors.map(e => e.message)
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const requestBody: ODataRequest = validationResult.data;
    const { configId, method, entitySet, filter, select, expand, top, skip, body, entityId } = requestBody;

    // Get OData configuration
    const { data: config, error: configError } = await supabase
      .from('bc_odata_config')
      .select('*')
      .eq('id', configId)
      .eq('is_active', true)
      .single();

    if (configError || !config) {
      await logToDatabase(supabase, 'bc-odata-proxy', 'error', 'OData config not found', { configId, configError }, executionId, undefined, user.id);
      return new Response(JSON.stringify({ error: 'Configuration error' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Build OData URL
    let odataUrl = `${config.base_url}/ODataV4/Company('${encodeURIComponent(config.company_name)}')/${entitySet}`;
    
    if (entityId) {
      odataUrl += `(${entityId})`;
    }

    // Add query parameters
    const queryParams = new URLSearchParams();
    if (filter) queryParams.append('$filter', filter);
    if (select) queryParams.append('$select', select);
    if (expand) queryParams.append('$expand', expand);
    if (top) queryParams.append('$top', top.toString());
    if (skip) queryParams.append('$skip', skip.toString());

    const queryString = queryParams.toString();
    if (queryString) {
      odataUrl += `?${queryString}`;
    }

    await logToDatabase(supabase, 'bc-odata-proxy', 'info', `OData Request: ${method} ${entitySet}`, { odataUrl, entityId }, executionId, undefined, user.id);

    // Prepare authentication
    let authValue: string;
    if (config.auth_type === 'basic') {
      const credentials = btoa(`${config.username}:${bcPassword}`);
      authValue = `Basic ${credentials}`;
    } else if (config.auth_type === 'ntlm') {
      const credentials = btoa(`${config.username}:${bcPassword}`);
      authValue = `Basic ${credentials}`;
    } else {
      throw new Error('Unsupported authentication type');
    }

    // Make request to BC OData API
    const apiStartTime = Date.now();
    const bcResponse = await fetch(odataUrl, {
      method,
      headers: {
        'Authorization': authValue,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'OData-MaxVersion': '4.0',
        'OData-Version': '4.0',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const apiDuration = Date.now() - apiStartTime;
    const responseBody = await bcResponse.json().catch(() => null);

    // Log API call using SECURITY DEFINER function
    await supabase.rpc('insert_api_call_log', {
      p_config_id: configId,
      p_endpoint_id: null,
      p_method: method,
      p_endpoint_path: odataUrl,
      p_request_body: body || null,
      p_response_status: bcResponse.status,
      p_response_body: responseBody,
      p_error_message: bcResponse.ok ? null : JSON.stringify(responseBody),
      p_duration_ms: apiDuration,
      p_called_by: user.id,
    });

    if (!bcResponse.ok) {
      await logToDatabase(supabase, 'bc-odata-proxy', 'error', 'BC API error', { status: bcResponse.status, entitySet }, executionId, Date.now() - startTime, user.id);
      return new Response(JSON.stringify({
        error: 'External API error',
        status: bcResponse.status,
      }), {
        status: bcResponse.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    await logToDatabase(supabase, 'bc-odata-proxy', 'info', 'Request completed successfully', { entitySet, recordCount: responseBody?.value?.length }, executionId, Date.now() - startTime, user.id);

    return new Response(JSON.stringify(responseBody), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    await logToDatabase(supabase, 'bc-odata-proxy', 'error', 'OData proxy error', { error: errorMessage }, executionId, Date.now() - startTime);
    return new Response(JSON.stringify({
      error: 'Request processing failed',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});