import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, clientstate",
};

// Logging helper for persistent logs
async function logToDatabase(
  supabase: any,
  functionName: string,
  level: 'debug' | 'info' | 'warn' | 'error',
  message: string,
  context?: Record<string, any>,
  executionId?: string
) {
  try {
    await supabase.rpc('insert_edge_function_log', {
      p_function_name: functionName,
      p_log_level: level,
      p_message: message,
      p_context: context || null,
      p_execution_id: executionId || null,
      p_duration_ms: null,
      p_user_id: null,
    });
  } catch (error) {
    console.error('Failed to write log to database:', error);
  }
}

// Validation schemas
const notificationSchema = z.object({
  subscriptionId: z.string().uuid('Invalid subscription ID'),
  changeType: z.enum(['created', 'updated', 'deleted']),
  resource: z.string().url('Invalid resource URL'),
  resourceData: z.record(z.any()).optional(),
  clientState: z.string().max(500).optional(),
});

const webhookPayloadSchema = z.object({
  value: z.array(notificationSchema).min(1, 'At least one notification required'),
});

serve(async (req) => {
  const executionId = crypto.randomUUID();
  
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

  try {
    await logToDatabase(supabase, 'bc-webhook-receiver', 'info', 'Webhook received', { method: req.method }, executionId);

    // Handle validation token request (BC subscription setup)
    if (req.method === "POST") {
      const params = new URL(req.url).searchParams;
      const validationToken = params.get("validationtoken");

      if (validationToken) {
        await logToDatabase(supabase, 'bc-webhook-receiver', 'info', 'Validation token request', { tokenLength: validationToken.length }, executionId);
        // Validate token format
        if (validationToken.length > 500) {
          await logToDatabase(supabase, 'bc-webhook-receiver', 'warn', 'Invalid validation token - too long', {}, executionId);
          return new Response("Invalid validation token", { status: 400 });
        }
        return new Response(validationToken, {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        });
      }
    }

    // Handle actual webhook notification
    const body = await req.json();

    // Validate webhook payload structure
    const validationResult = webhookPayloadSchema.safeParse(body);
    if (!validationResult.success) {
      await logToDatabase(supabase, 'bc-webhook-receiver', 'warn', 'Invalid webhook payload', { errors: validationResult.error.errors }, executionId);
      return new Response(
        JSON.stringify({ error: "Invalid payload structure", details: validationResult.error.errors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { value: notifications } = validationResult.data;

    // Validate clientState for all notifications
    for (const notification of notifications) {
      const { clientState, subscriptionId } = notification;
      
      // Check if this subscription exists and has matching clientState
      const { data: subscription, error: subError } = await supabase
        .from("bc_webhook_subscriptions")
        .select("expected_client_state, is_active")
        .eq("subscription_id", subscriptionId)
        .maybeSingle();

      if (subError) {
        await logToDatabase(supabase, 'bc-webhook-receiver', 'error', 'Error validating subscription', { subscriptionId, error: subError.message }, executionId);
        return new Response("Forbidden", { status: 403 });
      }

      if (!subscription) {
        await logToDatabase(supabase, 'bc-webhook-receiver', 'warn', 'Unknown subscription', { subscriptionId }, executionId);
        return new Response("Forbidden", { status: 403 });
      }

      if (!subscription.is_active) {
        await logToDatabase(supabase, 'bc-webhook-receiver', 'warn', 'Inactive subscription', { subscriptionId }, executionId);
        return new Response("Forbidden", { status: 403 });
      }

      // Validate clientState matches expected value
      if (subscription.expected_client_state && clientState !== subscription.expected_client_state) {
        await logToDatabase(supabase, 'bc-webhook-receiver', 'warn', 'Invalid clientState for subscription', { subscriptionId }, executionId);
        return new Response("Forbidden", { status: 403 });
      }
    }

    await logToDatabase(supabase, 'bc-webhook-receiver', 'info', `Processing ${notifications.length} notifications`, {}, executionId);

    // Process each notification
    for (const notification of notifications) {
      const {
        subscriptionId,
        changeType,
        resource,
        resourceData,
        clientState,
      } = notification;

      // Log the webhook using SECURITY DEFINER function
      const { data: logId, error: logError } = await supabase.rpc('insert_webhook_log', {
        p_subscription_id: subscriptionId,
        p_change_type: changeType,
        p_resource: resource,
        p_client_state: clientState || null,
        p_resource_data: resourceData || null,
        p_error_message: null,
        p_processed: false,
        p_sync_log_id: null,
      });

      if (logError) {
        await logToDatabase(supabase, 'bc-webhook-receiver', 'error', 'Error logging webhook', { error: logError.message }, executionId);
        continue;
      }

      // Determine entity type from resource
      let entityType = "unknown";
      if (resource.includes("/items")) entityType = "products";
      else if (resource.includes("/salesOrders")) entityType = "orders";
      else if (resource.includes("/customers")) entityType = "customers";
      else if (resource.includes("/salesInvoices")) entityType = "invoices";

      // Trigger background sync for this entity
      try {
        await logToDatabase(supabase, 'bc-webhook-receiver', 'info', `Triggering sync for entity: ${entityType}`, { changeType, resource }, executionId);

        // Call the bc-sync function asynchronously (fire and forget)
        fetch(`${SUPABASE_URL}/functions/v1/bc-sync`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            entityType,
            syncType: "webhook_triggered",
          }),
        })
          .then(async (syncResponse) => {
            const syncResult = await syncResponse.json();
            
            // Update webhook log with sync result
            await supabase
              .from("bc_webhook_logs")
              .update({
                processed: true,
                processed_at: new Date().toISOString(),
                sync_log_id: syncResult.syncLogId,
              })
              .eq("id", logId);
          })
          .catch(async (syncError: any) => {
            const errorMessage = syncError.message || "Unbekannter Fehler";
            
            await supabase
              .from("bc_webhook_logs")
              .update({
                processed: true,
                processed_at: new Date().toISOString(),
                error_message: errorMessage,
              })
              .eq("id", logId);

            // Send failure notification
            fetch(`${SUPABASE_URL}/functions/v1/notify-webhook-failure`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                webhookLogId: logId,
                subscriptionId,
                changeType,
                resource,
                errorMessage,
                timestamp: new Date().toISOString(),
              }),
            }).catch((notifyError) => {
              console.error("Error sending failure notification:", notifyError);
            });
          });
      } catch (error: any) {
        const errorMessage = error.message || "Unbekannter Fehler";
        await logToDatabase(supabase, 'bc-webhook-receiver', 'error', 'Error triggering sync', { error: errorMessage }, executionId);
        
        await supabase
          .from("bc_webhook_logs")
          .update({
            error_message: errorMessage,
            processed: true,
            processed_at: new Date().toISOString(),
          })
          .eq("id", logId);

        // Send failure notification
        fetch(`${SUPABASE_URL}/functions/v1/notify-webhook-failure`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            webhookLogId: logId,
            subscriptionId,
            changeType,
            resource,
            errorMessage,
            timestamp: new Date().toISOString(),
          }),
        }).catch((notifyError) => {
          console.error("Error sending failure notification:", notifyError);
        });
      }
    }

    await logToDatabase(supabase, 'bc-webhook-receiver', 'info', 'Webhooks processed successfully', { count: notifications.length }, executionId);

    // Return 202 Accepted immediately
    return new Response(
      JSON.stringify({ message: "Webhooks processed" }),
      {
        status: 202,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    const errorMessage = error.message || String(error);
    await logToDatabase(supabase, 'bc-webhook-receiver', 'error', 'Webhook receiver error', { error: errorMessage }, executionId);
    return new Response(
      JSON.stringify({ error: "Webhook processing failed" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});