import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WebhookFailureNotification {
  webhookLogId: string;
  subscriptionId: string;
  changeType: string;
  resource: string;
  errorMessage: string;
  timestamp: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication (either JWT or scheduler secret)
    const authHeader = req.headers.get('Authorization');
    const schedulerSecret = req.headers.get('X-Scheduler-Secret');
    const expectedSecret = Deno.env.get('SCHEDULER_SECRET');
    
    const isSchedulerCall = schedulerSecret && schedulerSecret === expectedSecret;
    const isAuthenticatedUser = !!authHeader;
    
    if (!isSchedulerCall && !isAuthenticatedUser) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const notification: WebhookFailureNotification = await req.json();
    console.log("Processing webhook failure notification:", notification);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    // Get all admin users
    const { data: adminRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("user_id, profiles!inner(full_name)")
      .eq("role", "admin");

    if (rolesError) {
      console.error("Error fetching admin roles:", rolesError);
      throw rolesError;
    }

    if (!adminRoles || adminRoles.length === 0) {
      console.log("No admin users found to notify");
      return new Response(
        JSON.stringify({ message: "No admins to notify" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create in-app notifications for all admins using SECURITY DEFINER function
    for (const admin of adminRoles) {
      try {
        await supabase.rpc('insert_notification', {
          p_user_id: admin.user_id,
          p_title: 'BC Webhook-Fehler',
          p_message: `Webhook-Verarbeitung fehlgeschlagen: ${notification.changeType} auf ${notification.resource}. Fehler: ${notification.errorMessage}`,
          p_type: 'webhook_failure',
          p_related_id: notification.webhookLogId,
        });
      } catch (notifError) {
        console.error(`Error creating notification for admin ${admin.user_id}:`, notifError);
      }
    }

    console.log(`Created ${adminRoles.length} in-app notifications`);

    // Send email notifications if Resend is configured
    if (RESEND_API_KEY) {
      console.log("Email notifications are configured but temporarily disabled due to module resolution");
      // TODO: Re-enable email notifications once Resend module resolution is fixed
    }

    return new Response(
      JSON.stringify({
        success: true,
        notifiedAdmins: adminRoles.length,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Notification error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
