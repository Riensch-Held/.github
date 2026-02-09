import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const apiVersion = '2025-07';

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if called by scheduler (internal call) or by user
    const schedulerSecret = req.headers.get('X-Scheduler-Secret');
    const expectedSecret = Deno.env.get('SCHEDULER_SECRET');
    const isSchedulerCall = schedulerSecret && schedulerSecret === expectedSecret;

    // Verify user is admin (only if not a scheduler call)
    if (!isSchedulerCall) {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader) {
        throw new Error('Unauthorized');
      }
      
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabase.auth.getUser(token);
      
      if (!user) {
        throw new Error('Unauthorized');
      }

      const { data: roleData } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .single();

      if (!roleData) {
        throw new Error('Admin access required');
      }
    }

    // Fetch active Shopify stores
    const { data: stores, error: storesError } = await supabase
      .from('shopify_stores')
      .select('*')
      .eq('is_active', true)
      .eq('sync_enabled', true);

    if (storesError) {
      throw new Error(`Failed to fetch stores: ${storesError.message}`);
    }

    if (!stores || stores.length === 0) {
      console.log('No active stores configured for sync');
      return new Response(
        JSON.stringify({ success: true, synced: 0, failed: 0, total: 0, message: 'No active stores' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Syncing orders from ${stores.length} store(s)`);

    let totalSynced = 0;
    let totalFailed = 0;
    let totalOrders = 0;

    // Process each store
    for (const store of stores) {
      console.log(`Fetching orders from ${store.store_name} (${store.permanent_domain})`);

      // Get store-specific access token based on store configuration
      let shopifyToken: string | undefined;
      
      // Check for store-specific token first, then fall back to admin_token_secret_name
      if (store.permanent_domain?.includes('finum-b2b-europe') || store.store_name?.toLowerCase().includes('europe')) {
        shopifyToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN_EUROPE');
      } else if (store.permanent_domain?.includes('finum-north-america') || store.store_name?.toLowerCase().includes('north america')) {
        shopifyToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN_NA');
      } else if (store.admin_token_secret_name) {
        shopifyToken = Deno.env.get(store.admin_token_secret_name);
      } else {
        shopifyToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN');
      }
      
      if (!shopifyToken) {
        console.error(`No access token found for store ${store.store_name}`);
        continue;
      }

      try {
        // Fetch orders from this store
        const response = await fetch(
          `https://${store.permanent_domain}/admin/api/${apiVersion}/orders.json?status=any&limit=250`,
          {
            headers: {
              'X-Shopify-Access-Token': shopifyToken,
              'Content-Type': 'application/json',
            },
          }
        );

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`Shopify API error for ${store.store_name}:`, response.status, errorText);
          continue;
        }

        const data = await response.json();
        const orders = data.orders || [];
        totalOrders += orders.length;

        console.log(`Fetched ${orders.length} orders from ${store.store_name}`);

        // Store each order in database
        for (const order of orders) {
        try {
          const orderData = {
            shopify_order_id: order.id.toString(),
            store_id: store.id,
            order_number: order.name || order.order_number?.toString(),
            email: order.email,
            phone: order.phone,
            total_price: parseFloat(order.total_price),
            currency: order.currency,
            financial_status: order.financial_status,
            fulfillment_status: order.fulfillment_status,
            customer_name: order.customer ? `${order.customer.first_name || ''} ${order.customer.last_name || ''}`.trim() : null,
            customer_address: order.customer?.default_address || null,
            line_items: order.line_items,
            shipping_address: order.shipping_address,
            billing_address: order.billing_address,
            order_date: order.created_at,
            bc_sync_status: 'pending',
          };

          const { error } = await supabase
            .from('shopify_orders')
            .upsert(orderData, { onConflict: 'shopify_order_id' });

          if (error) {
            console.error(`Error storing order ${order.name}:`, error);
            totalFailed++;
          } else {
            totalSynced++;
          }
        } catch (err) {
          console.error(`Error processing order ${order.name}:`, err);
          totalFailed++;
        }
      }
      } catch (storeError) {
        console.error(`Error syncing store ${store.store_name}:`, storeError);
      }
    }

    console.log(`Sync complete: ${totalSynced} synced, ${totalFailed} failed from ${stores.length} store(s)`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        synced: totalSynced, 
        failed: totalFailed,
        total: totalOrders,
        stores: stores.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in sync-shopify-orders:', error);
    return new Response(
      JSON.stringify({ error: error.message || String(error) }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
