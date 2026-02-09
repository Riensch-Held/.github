import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schemas
const requestSchema = z.object({
  processAll: z.boolean().optional().default(false),
});

const lineItemSchema = z.object({
  quantity: z.number().int().positive('Quantity must be positive'),
  price: z.string().or(z.number()),
  title: z.string().min(1),
  sku: z.string().optional(),
});

const addressSchema = z.object({
  address1: z.string().optional(),
  address2: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  country: z.string().optional(),
  zip: z.string().optional(),
});

const orderSchema = z.object({
  id: z.string().uuid(),
  shopify_order_id: z.string(),
  order_number: z.string(),
  customer_name: z.string().optional(),
  email: z.string().email().optional(),
  total_price: z.number().positive('Total price must be positive'),
  currency: z.string().length(3),
  line_items: z.array(lineItemSchema).min(1, 'Order must have at least one item'),
  shipping_address: addressSchema.optional(),
  billing_address: addressSchema.optional(),
  order_date: z.string(),
  bc_sync_attempts: z.number().int().min(0),
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!;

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

    const rawBody = await req.json();
    
    // Validate request body
    const validationResult = requestSchema.safeParse(rawBody);
    if (!validationResult.success) {
      return new Response(
        JSON.stringify({ error: 'Invalid request', details: validationResult.error.errors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { processAll } = validationResult.data;

    console.log('Fetching pending Shopify orders...');

    // Get pending orders
    const { data: orders, error: fetchError } = await supabase
      .from('shopify_orders')
      .select('*')
      .eq('bc_sync_status', 'pending')
      .order('order_date', { ascending: true })
      .limit(processAll ? 100 : 10);

    if (fetchError) throw fetchError;
    if (!orders || orders.length === 0) {
      return new Response(
        JSON.stringify({ success: true, successful: 0, failed: 0, message: 'No pending orders' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate all orders before processing
    for (const order of orders) {
      const orderValidation = orderSchema.safeParse(order);
      if (!orderValidation.success) {
        console.error(`Invalid order ${order.order_number}:`, orderValidation.error);
        await supabase
          .from('shopify_orders')
          .update({ 
            bc_sync_status: 'failed',
            bc_sync_error: 'Invalid order data: ' + orderValidation.error.errors.map(e => e.message).join(', ')
          })
          .eq('id', order.id);
        continue;
      }
    }

    console.log(`Processing ${orders.length} orders with AI agent...`);

    let successful = 0;
    let failed = 0;

    // Get BC connection config
    const { data: bcConfig } = await supabase
      .from('bc_connection_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (!bcConfig) {
      console.log('No active BC connection found - skipping BC sync');
      return new Response(
        JSON.stringify({ 
          success: true, 
          successful: 0, 
          failed: 0,
          skipped: orders.length,
          message: 'BC not configured - skipping sync' 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate required BC config fields
    if (!bcConfig.tenant_id || !bcConfig.client_id || !bcConfig.company_id) {
      console.log('BC config incomplete - skipping BC sync');
      return new Response(
        JSON.stringify({ 
          success: true, 
          successful: 0, 
          failed: 0,
          skipped: orders.length,
          message: 'BC config incomplete (missing tenant_id, client_id, or company_id) - skipping sync' 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Process each order with AI
    for (const order of orders) {
      try {
        // Update attempt count
        await supabase
          .from('shopify_orders')
          .update({ 
            bc_sync_attempts: order.bc_sync_attempts + 1,
            last_bc_sync_attempt: new Date().toISOString()
          })
          .eq('id', order.id);

        // Prepare order data for AI processing
        const orderContext = {
          orderNumber: order.order_number,
          customerName: order.customer_name,
          customerEmail: order.email,
          totalPrice: order.total_price,
          currency: order.currency,
          lineItems: order.line_items,
          shippingAddress: order.shipping_address,
          billingAddress: order.billing_address,
          orderDate: order.order_date,
        };

        const systemPrompt = `You are a Business Central integration agent. Your task is to convert Shopify orders into valid Business Central sales orders.

Business Central Configuration:
- Company: ${bcConfig.company_name || 'Riensch&Held GmbH & Co. KG'}
- Management Contact: ${bcConfig.management_email || 'e.justus@riensch.de'}
- Target Folder: ${bcConfig.shopify_folder_path || 'Shopify Orders'}
- API Endpoint: ${bcConfig.api_url}/SalesOrder
- Authentication: Basic Auth with username and password from config

Required Sales Order Structure:
- Customer Number (map from customer name/email)
- Order Date
- Line Items with:
  - Item Number (product SKU or article number)
  - Quantity
  - Unit Price
  - Description
- Document Folder: ${bcConfig.shopify_folder_path || 'Shopify Orders'}

Transform the Shopify order into a BC-compatible format. Handle missing data gracefully by:
- Creating reasonable defaults for missing fields
- Validating all required fields exist
- Formatting addresses according to BC requirements
- Ensuring item numbers match BC product catalog
- Setting the document folder path to: ${bcConfig.shopify_folder_path || 'Shopify Orders'}

Return a JSON object with:
{
  "bcOrderPayload": { /* BC API compatible order object with folder path */ },
  "validationIssues": [ /* list any data quality issues */ ],
  "recommendations": "suggestions for data improvement"
}`;

        const userPrompt = `Convert this Shopify order to Business Central format:\n\n${JSON.stringify(orderContext, null, 2)}`;

        // Call AI to process order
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
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.3,
          }),
        });

        if (!aiResponse.ok) {
          throw new Error(`AI API error: ${aiResponse.status}`);
        }

        const aiResult = await aiResponse.json();
        const aiContent = aiResult.choices[0].message.content;
        
        // Parse AI response
        let bcOrderData;
        try {
          // Extract JSON from markdown if present
          const jsonMatch = aiContent.match(/```json\n([\s\S]*?)\n```/) || aiContent.match(/\{[\s\S]*\}/);
          const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : aiContent;
          bcOrderData = JSON.parse(jsonStr);
        } catch (e) {
          throw new Error('AI response parsing failed');
        }

        // Send to Business Central
        const bcAuth = btoa(`${bcConfig.username}:${bcConfig.password || Deno.env.get('BC_CLIENT_SECRET')}`);
        const bcResponse = await fetch(`${bcConfig.api_url}/api/v2.0/companies(${bcConfig.company_id})/salesOrders`, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${bcAuth}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(bcOrderData.bcOrderPayload),
        });

        if (bcResponse.ok) {
          const bcOrder = await bcResponse.json();
          
          // Mark as successfully synced
          await supabase
            .from('shopify_orders')
            .update({
              bc_sync_status: 'completed',
              bc_order_number: bcOrder.number || bcOrder.id,
              bc_sync_error: null,
            })
            .eq('id', order.id);

          successful++;
          console.log(`✓ Order ${order.order_number} synced successfully`);
        } else {
          console.error('BC API error:', bcResponse.status, await bcResponse.text());
          throw new Error(`BC sync failed with status ${bcResponse.status}`);
        }

      } catch (error: any) {
        console.error(`✗ Failed to process order ${order.order_number}:`, error);
        
        // Update with error
        await supabase
          .from('shopify_orders')
          .update({
            bc_sync_status: order.bc_sync_attempts >= 3 ? 'failed' : 'pending',
            bc_sync_error: 'Processing failed',
          })
          .eq('id', order.id);

        failed++;
      }
    }

    console.log(`Processing complete: ${successful} successful, ${failed} failed`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        successful, 
        failed,
        total: orders.length 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in process-shopify-orders-to-bc:', error);
    return new Response(
      JSON.stringify({ error: 'Processing failed' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
