import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@4.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SyncAlertRequest {
  syncType: string;
  entityType: string;
  errorMessage: string;
  syncLogId?: string;
  shopName?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { syncType, entityType, errorMessage, syncLogId, shopName }: SyncAlertRequest = await req.json();

    console.log("Sending BC sync failure alert:", { syncType, entityType, shopName });

    // Create Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get all admin users
    const { data: adminRoles, error: rolesError } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'admin');

    if (rolesError || !adminRoles || adminRoles.length === 0) {
      console.error("Failed to fetch admin users:", rolesError);
      throw new Error("No admin users found");
    }

    // Get admin emails
    const adminEmails: string[] = [];
    for (const role of adminRoles) {
      try {
        const userResponse = await fetch(
          `${supabaseUrl}/auth/v1/admin/users/${role.user_id}`,
          {
            headers: {
              "Authorization": `Bearer ${supabaseServiceKey}`,
              "apikey": supabaseServiceKey,
            },
          }
        );
        
        if (userResponse.ok) {
          const userData = await userResponse.json();
          if (userData.email) {
            adminEmails.push(userData.email);
          }
        }
      } catch (error) {
        console.error("Error fetching admin email:", error);
      }
    }

    if (adminEmails.length === 0) {
      throw new Error("No admin emails found");
    }

    console.log(`Sending alert to ${adminEmails.length} administrators`);

    const shopDisplayName = shopName || "Business Central";
    const timestamp = new Date().toLocaleString('de-DE', { 
      timeZone: 'Europe/Berlin',
      dateStyle: 'full',
      timeStyle: 'long'
    });

    // Send email to all admins
    const emailPromises = adminEmails.map(email => 
      resend.emails.send({
        from: "BC Sync Alert <onboarding@resend.dev>",
        to: [email],
        subject: `⚠️ BC Sync Fehler - ${shopDisplayName}`,
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <style>
                body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                .header { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
                .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
                .alert-badge { display: inline-block; padding: 8px 16px; border-radius: 20px; font-weight: bold; color: white; background: #ef4444; }
                .details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ef4444; }
                .detail-row { padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
                .detail-row:last-child { border-bottom: none; }
                .label { font-weight: bold; color: #6b7280; }
                .error-box { background: #fee2e2; border: 1px solid #ef4444; border-radius: 8px; padding: 15px; margin: 20px 0; }
                .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1 style="margin: 0;">⚠️ BC Sync Fehler</h1>
                </div>
                <div class="content">
                  <h2>Hallo Administrator,</h2>
                  <p>Die Business Central Synchronisierung ist fehlgeschlagen und erfordert Ihre Aufmerksamkeit.</p>
                  <div style="text-align: center; margin: 20px 0;">
                    <span class="alert-badge">Synchronisierung fehlgeschlagen</span>
                  </div>
                  <div class="details">
                    <div class="detail-row">
                      <span class="label">Shop:</span> ${shopDisplayName}
                    </div>
                    <div class="detail-row">
                      <span class="label">Sync-Typ:</span> ${syncType}
                    </div>
                    <div class="detail-row">
                      <span class="label">Entitätstyp:</span> ${entityType}
                    </div>
                    <div class="detail-row">
                      <span class="label">Zeitpunkt:</span> ${timestamp}
                    </div>
                    ${syncLogId ? `<div class="detail-row"><span class="label">Log-ID:</span> ${syncLogId}</div>` : ''}
                  </div>
                  <div class="error-box">
                    <strong>Fehlermeldung:</strong><br>
                    ${errorMessage}
                  </div>
                  <p style="margin-top: 20px;">
                    <strong>Empfohlene Maßnahmen:</strong>
                  </p>
                  <ul>
                    <li>Überprüfen Sie die BC-Verbindungskonfiguration</li>
                    <li>Stellen Sie sicher, dass alle Zugangsdaten korrekt sind</li>
                    <li>Prüfen Sie die API-Logs im Admin-Panel</li>
                    <li>Kontaktieren Sie den Support, wenn das Problem weiterhin besteht</li>
                  </ul>
                  <div class="footer">
                    <p>Dies ist eine automatische Benachrichtigung des BC Sync Monitoring Systems.</p>
                  </div>
                </div>
              </div>
            </body>
          </html>
        `,
      })
    );

    const results = await Promise.allSettled(emailPromises);
    const successCount = results.filter(r => r.status === 'fulfilled').length;
    
    console.log(`Alert emails sent: ${successCount}/${adminEmails.length}`);

    return new Response(JSON.stringify({ 
      success: true,
      emailsSent: successCount,
      totalAdmins: adminEmails.length
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error sending BC sync alert:", error);
    return new Response(
      JSON.stringify({ 
        error: error.message || "Failed to send BC sync alert",
        details: error.toString()
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
