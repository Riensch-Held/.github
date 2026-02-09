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
    const shopifyToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN')!;
    const shopifyDomain = 'riensch-und-held-a23w8.myshopify.com';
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

    console.log('Fetching orders from Shopify...');

    // Fetch orders from Shopify
    const response = await fetch(
      `https://${shopifyDomain}/admin/api/${apiVersion}/orders.json?status=any&limit=250`,
      {
        headers: {
          'X-Shopify-Access-Token': shopifyToken,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Shopify API error:', response.status, errorText);
      throw new Error(`Shopify API error: ${response.status}`);
    }

    const data = await response.json();
    const orders = data.orders || [];

    console.log(`Fetched ${orders.length} orders from Shopify`);

    let synced = 0;
    let failed = 0;

    // Store each order in database
    for (const order of orders) {
      try {
        const orderData = {
          shopify_order_id: order.id.toString(),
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
          failed++;
        } else {
          synced++;
        }
      } catch (err) {
        console.error(`Error processing order ${order.name}:`, err);
        failed++;
      }
    }

    console.log(`Sync complete: ${synced} synced, ${failed} failed`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        synced, 
        failed,
        total: orders.length 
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
