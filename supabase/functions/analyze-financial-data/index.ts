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
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

    if (!lovableApiKey) {
      return new Response(
        JSON.stringify({ error: 'Lovable AI API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { query, reconciliationId, analysisType } = await req.json();

    if (analysisType === 'reconciliation_analysis' && reconciliationId) {
      // Fetch reconciliation data
      const { data: reconciliation, error } = await supabase
        .from('platform_reconciliation')
        .select('*')
        .eq('id', reconciliationId)
        .single();

      if (error || !reconciliation) {
        return new Response(
          JSON.stringify({ error: 'Reconciliation record not found' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Prepare analysis prompt
      const analysisPrompt = `Analyze the following platform reconciliation data and provide insights:

Platform: ${reconciliation.platform_name}
Period: ${reconciliation.reconciliation_period_start} to ${reconciliation.reconciliation_period_end}
Total Orders: ${reconciliation.total_orders}
Gross Sales: €${reconciliation.gross_sales}
Platform Fees: €${reconciliation.platform_fees}
Shipping Fees: €${reconciliation.shipping_fees}
Transaction Fees: €${reconciliation.transaction_fees}
Commissions: €${reconciliation.commissions}
Refunds: €${reconciliation.refunds}
Net Payout: €${reconciliation.net_payout}

Please analyze:
1. Are the fees and commissions proportionate to industry standards?
2. Are there any unusual patterns or anomalies?
3. What is the effective commission rate?
4. How does the refund rate compare?
5. Provide actionable recommendations.

Format your response as JSON with these fields:
- overall_assessment: brief summary
- fee_analysis: analysis of fees
- anomalies: array of detected anomalies
- recommendations: array of actionable recommendations
- effective_commission_rate: calculated percentage
- refund_rate: calculated percentage`;

      // Call Lovable AI
      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            {
              role: 'system',
              content: 'You are a financial analyst specializing in e-commerce platform reconciliation. Provide detailed, data-driven insights.',
            },
            {
              role: 'user',
              content: analysisPrompt,
            },
          ],
          response_format: { type: 'json_object' },
        }),
      });

      if (!aiResponse.ok) {
        const errorText = await aiResponse.text();
        console.error('Lovable AI error:', errorText);
        return new Response(
          JSON.stringify({ error: 'AI analysis failed' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const aiData = await aiResponse.json();
      const analysis = JSON.parse(aiData.choices[0].message.content);

      // Save analysis to database
      const { error: updateError } = await supabase
        .from('platform_reconciliation')
        .update({
          ai_analysis: analysis,
          anomalies_detected: analysis.anomalies || [],
        })
        .eq('id', reconciliationId);

      if (updateError) {
        console.error('Error saving analysis:', updateError);
      }

      return new Response(
        JSON.stringify({ success: true, analysis }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (analysisType === 'natural_query') {
      // Natural language query for sales/operations data
      
      // First, get relevant data based on query context
      let context = '';
      
      // Fetch recent orders
      const { data: orders } = await supabase
        .from('shopify_orders')
        .select('order_number, total_price, order_date, bc_sync_status')
        .order('order_date', { ascending: false })
        .limit(100);

      // Fetch reconciliation summary
      const { data: reconciliations } = await supabase
        .from('platform_reconciliation')
        .select('platform_name, gross_sales, net_payout, reconciliation_period_start, reconciliation_period_end')
        .order('reconciliation_period_start', { ascending: false })
        .limit(20);

      // Fetch shipment stats
      const { data: shipments } = await supabase
        .from('sendcloud_shipments')
        .select('status, carrier_name, shipment_date')
        .order('shipment_date', { ascending: false })
        .limit(50);

      context = `Recent Orders: ${JSON.stringify(orders || [])}

Recent Reconciliations: ${JSON.stringify(reconciliations || [])}

Recent Shipments: ${JSON.stringify(shipments || [])}`;

      // Call Lovable AI with context
      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [
            {
              role: 'system',
              content: `You are a business intelligence assistant. You have access to e-commerce data including orders, financial reconciliation, and shipments. Answer questions clearly and provide data-driven insights.

Available data context:
${context}`,
            },
            {
              role: 'user',
              content: query,
            },
          ],
        }),
      });

      if (!aiResponse.ok) {
        const errorText = await aiResponse.text();
        console.error('Lovable AI error:', errorText);
        return new Response(
          JSON.stringify({ error: 'AI query failed' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const aiData = await aiResponse.json();
      const answer = aiData.choices[0].message.content;

      return new Response(
        JSON.stringify({ success: true, answer }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid analysis type' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Financial analysis error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});