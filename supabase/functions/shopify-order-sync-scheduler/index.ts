import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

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
  durationMs?: number
) {
  try {
    await supabase.rpc('insert_edge_function_log', {
      p_function_name: functionName,
      p_log_level: level,
      p_message: message,
      p_context: context || null,
      p_execution_id: executionId || null,
      p_duration_ms: durationMs || null,
      p_user_id: null,
    });
  } catch (error) {
    console.error('Failed to write log to database:', error);
  }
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
    // Note: This function has verify_jwt = false in config.toml
    // It's called by Supabase cron jobs which cannot send custom headers
    // Security is handled by the internal Supabase infrastructure

    await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'info', 'Starting Shopify order sync scheduler', {}, executionId);

    const results = {
      syncShopifyOrders: null as any,
      processOrders: null as any,
      errors: [] as string[],
    };

    // Step 1: Sync orders from Shopify
    await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'info', 'Step 1: Syncing orders from Shopify', {}, executionId);
    try {
      const syncResponse = await supabase.functions.invoke('sync-shopify-orders', {
        body: {},
      });

      if (syncResponse.error) {
        throw syncResponse.error;
      }

      results.syncShopifyOrders = syncResponse.data;
      await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'info', 'Shopify orders synced', { data: syncResponse.data }, executionId);
    } catch (error) {
      const errorMsg = `Failed to sync Shopify orders: ${error instanceof Error ? error.message : String(error)}`;
      await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'error', errorMsg, {}, executionId);
      results.errors.push(errorMsg);
    }

    // Step 2: Check if BC is configured before attempting sync
    const { data: bcConfig } = await supabase
      .from('bc_connection_config')
      .select('tenant_id, client_id, company_id')
      .eq('is_active', true)
      .maybeSingle();

    const bcConfigComplete = bcConfig?.tenant_id && bcConfig?.client_id && bcConfig?.company_id;

    if (!bcConfigComplete) {
      // BC not configured - log as INFO, not ERROR
      await logToDatabase(
        supabase, 
        'shopify-order-sync-scheduler', 
        'info', 
        'Step 2: Skipping BC sync - BC not configured or incomplete', 
        { bcConfig: bcConfig ? { hasTenant: !!bcConfig.tenant_id, hasClient: !!bcConfig.client_id, hasCompany: !!bcConfig.company_id } : null }, 
        executionId
      );
      results.processOrders = { skipped: true, reason: 'BC not configured' };
    } else {
      // BC is configured - proceed with sync
      await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'info', 'Step 2: Processing pending orders to BC', {}, executionId);
      try {
        const processResponse = await supabase.functions.invoke('process-shopify-orders-to-bc', {
          body: { processAll: true },
        });

        if (processResponse.error) {
          throw processResponse.error;
        }

        results.processOrders = processResponse.data;
        await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'info', 'Orders processed to BC', { data: processResponse.data }, executionId);
      } catch (error) {
        const errorMsg = `Failed to process orders to BC: ${error instanceof Error ? error.message : String(error)}`;
        await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'error', errorMsg, {}, executionId);
        results.errors.push(errorMsg);
      }
    }

    // Log the scheduler run using SECURITY DEFINER function
    await supabase.rpc('insert_api_call_log', {
      p_method: 'SCHEDULER',
      p_endpoint_path: '/shopify-order-sync-scheduler',
      p_response_status: results.errors.length > 0 ? 500 : 200,
      p_request_body: { scheduled: true },
      p_response_body: results,
      p_error_message: results.errors.length > 0 ? results.errors.join('; ') : null,
      p_duration_ms: Date.now() - startTime,
    });

    const statusCode = results.errors.length > 0 ? 500 : 200;
    const message = results.errors.length > 0 
      ? 'Scheduler completed with errors' 
      : 'Scheduler completed successfully';

    await logToDatabase(
      supabase, 
      'shopify-order-sync-scheduler', 
      results.errors.length > 0 ? 'warn' : 'info', 
      message, 
      { errors: results.errors }, 
      executionId, 
      Date.now() - startTime
    );

    return new Response(
      JSON.stringify({
        success: results.errors.length === 0,
        message,
        results,
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: statusCode,
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    await logToDatabase(supabase, 'shopify-order-sync-scheduler', 'error', 'Scheduler critical error', { error: errorMessage }, executionId, Date.now() - startTime);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Scheduler failed',
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
