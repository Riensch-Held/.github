import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Starting Shopify order sync scheduler...');

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const schedulerSecret = Deno.env.get('SCHEDULER_SECRET')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const results = {
      syncShopifyOrders: null as any,
      processOrders: null as any,
      errors: [] as string[],
    };

    // Step 1: Sync orders from Shopify
    console.log('Step 1: Syncing orders from Shopify...');
    try {
      const syncResponse = await supabase.functions.invoke('sync-shopify-orders', {
        body: {},
        headers: {
          'X-Scheduler-Secret': schedulerSecret,
        },
      });

      if (syncResponse.error) {
        throw syncResponse.error;
      }

      results.syncShopifyOrders = syncResponse.data;
      console.log('Shopify orders synced:', syncResponse.data);
    } catch (error) {
      const errorMsg = `Failed to sync Shopify orders: ${error instanceof Error ? error.message : String(error)}`;
      console.error(errorMsg);
      results.errors.push(errorMsg);
    }

    // Step 2: Process pending orders to Business Central
    console.log('Step 2: Processing pending orders to BC...');
    try {
      const processResponse = await supabase.functions.invoke('process-shopify-orders-to-bc', {
        body: { processAll: true },
        headers: {
          'X-Scheduler-Secret': schedulerSecret,
        },
      });

      if (processResponse.error) {
        throw processResponse.error;
      }

      results.processOrders = processResponse.data;
      console.log('Orders processed to BC:', processResponse.data);
    } catch (error) {
      const errorMsg = `Failed to process orders to BC: ${error instanceof Error ? error.message : String(error)}`;
      console.error(errorMsg);
      results.errors.push(errorMsg);
    }

    // Log the scheduler run
    const { error: logError } = await supabase
      .from('bc_api_call_logs')
      .insert({
        endpoint: 'shopify-order-sync-scheduler',
        method: 'POST',
        status_code: results.errors.length > 0 ? 500 : 200,
        request_payload: { scheduled: true },
        response_payload: results,
      });

    if (logError) {
      console.error('Failed to log scheduler run:', logError);
    }

    const statusCode = results.errors.length > 0 ? 500 : 200;
    const message = results.errors.length > 0 
      ? 'Scheduler completed with errors' 
      : 'Scheduler completed successfully';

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
    console.error('Scheduler error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
