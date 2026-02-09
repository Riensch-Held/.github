import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, clientstate",
};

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
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

  try {
    console.log("Webhook received:", req.method, req.url);

    // Handle validation token request (BC subscription setup)
    if (req.method === "POST") {
      const params = new URL(req.url).searchParams;
      const validationToken = params.get("validationtoken");

      if (validationToken) {
        console.log("Validation token request:", validationToken);
        // Validate token format
        if (validationToken.length > 500) {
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
    console.log("Webhook payload:", JSON.stringify(body));

    // Validate webhook payload structure
    const validationResult = webhookPayloadSchema.safeParse(body);
    if (!validationResult.success) {
      console.error("Invalid webhook payload:", validationResult.error);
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
        console.error("Error validating subscription:", subError);
        return new Response("Forbidden", { status: 403 });
      }

      if (!subscription) {
        console.error("Unknown subscription:", subscriptionId);
        return new Response("Forbidden", { status: 403 });
      }

      if (!subscription.is_active) {
        console.error("Inactive subscription:", subscriptionId);
        return new Response("Forbidden", { status: 403 });
      }

      // Validate clientState matches expected value
      if (subscription.expected_client_state && clientState !== subscription.expected_client_state) {
        console.error("Invalid clientState for subscription:", subscriptionId);
        return new Response("Forbidden", { status: 403 });
      }
    }

    // Process each notification
    for (const notification of notifications) {
      const {
        subscriptionId,
        changeType,
        resource,
        resourceData,
        clientState,
      } = notification;

      console.log(`Processing notification: ${changeType} on ${resource}`);

      // Log the webhook
      const { data: logData, error: logError } = await supabase
        .from("bc_webhook_logs")
        .insert({
          subscription_id: subscriptionId,
          change_type: changeType,
          resource,
          resource_data: resourceData,
          client_state: clientState,
          processed: false,
        })
        .select()
        .single();

      if (logError) {
        console.error("Error logging webhook:", logError);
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
        console.log(`Triggering sync for entity: ${entityType}`);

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
            console.log("Sync result:", syncResult);

            // Update webhook log with sync result
            await supabase
              .from("bc_webhook_logs")
              .update({
                processed: true,
                processed_at: new Date().toISOString(),
                sync_log_id: syncResult.syncLogId,
              })
              .eq("id", logData.id);
          })
          .catch(async (syncError: any) => {
            console.error("Background sync error:", syncError);
            const errorMessage = syncError.message || "Unbekannter Fehler";
            
            await supabase
              .from("bc_webhook_logs")
              .update({
                processed: true,
                processed_at: new Date().toISOString(),
                error_message: errorMessage,
              })
              .eq("id", logData.id);

            // Send failure notification
            fetch(`${SUPABASE_URL}/functions/v1/notify-webhook-failure`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                webhookLogId: logData.id,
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
        console.error("Error triggering sync:", error);
        const errorMessage = error.message || "Unbekannter Fehler";
        
        await supabase
          .from("bc_webhook_logs")
          .update({
            error_message: errorMessage,
            processed: true,
            processed_at: new Date().toISOString(),
          })
          .eq("id", logData.id);

        // Send failure notification
        fetch(`${SUPABASE_URL}/functions/v1/notify-webhook-failure`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            webhookLogId: logData.id,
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

    // Return 202 Accepted immediately
    return new Response(
      JSON.stringify({ message: "Webhooks processed" }),
      {
        status: 202,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Webhook receiver error:", error);
    return new Response(
      JSON.stringify({ error: "Webhook processing failed" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
