import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@4.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface NotificationRequest {
  to: string; // Can be email or user ID
  employeeName: string;
  requestType: string;
  status: "approved" | "rejected" | "pending";
  startDate?: string;
  endDate?: string;
  reason?: string;
  reviewerName: string;
  adminId?: string;
  recipientType?: "employee" | "admin"; // New field to indicate recipient type
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authentication check - verify JWT token is present
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Missing authentication token' }), { 
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }

    const { to, employeeName, requestType, status, startDate, endDate, reason, reviewerName, adminId, recipientType }: NotificationRequest = await req.json();

    // Resolve email from user ID if needed
    let recipientEmail = to;
    const supabaseAdminUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    // If 'to' looks like a UUID, fetch the email
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(to)) {
      try {
        console.log("Fetching email for user ID:", to);
        
        const userResponse = await fetch(
          `${supabaseAdminUrl}/auth/v1/admin/users/${to}`,
          {
            headers: {
              "Authorization": `Bearer ${supabaseServiceKey}`,
              "apikey": supabaseServiceKey || "",
            },
          }
        );
        
        if (userResponse.ok) {
          const userData = await userResponse.json();
          console.log("User data fetched successfully");
          if (userData.email) {
            recipientEmail = userData.email;
            console.log("Resolved email:", recipientEmail);
          }
        } else {
          console.error("Failed to fetch user data:", await userResponse.text());
        }
      } catch (emailError) {
        console.error("Error fetching user email:", emailError);
      }
    }

    console.log("Sending notification email to:", recipientEmail);

    const statusText = status === "approved" ? "Genehmigt" : status === "rejected" ? "Abgelehnt" : "Zur Genehmigung";
    const statusColor = status === "approved" ? "#22c55e" : status === "rejected" ? "#ef4444" : "#3b82f6";

    // Customize subject and greeting based on recipient type
    let subject = "";
    let greeting = "";
    let mainMessage = "";

    if (recipientType === "admin") {
      // Email to admin who performed the action
      subject = `Bestätigung: ${requestType} ${statusText}`;
      greeting = `Hallo ${reviewerName}`;
      mainMessage = `Sie haben den ${requestType} von ${employeeName} ${status === "approved" ? "genehmigt" : "abgelehnt"}.`;
    } else {
      // Email to employee
      subject = status === "pending" ? `Neuer Antrag: ${requestType} von ${employeeName}` : `Antrag ${statusText}: ${requestType}`;
      greeting = `Hallo ${status === "pending" ? reviewerName : employeeName}`;
      mainMessage = status === "pending" 
        ? "Ein neuer Antrag wartet auf Ihre Genehmigung:" 
        : "Ihr Antrag wurde bearbeitet:";
    }

    // Retry logic for rate limiting
    const sendEmailWithRetry = async (maxRetries = 3, delayMs = 600): Promise<any> => {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const response = await resend.emails.send({
            from: "Urlaubsverwaltung <onboarding@resend.dev>",
            to: [recipientEmail],
            subject,
            html: `
              <!DOCTYPE html>
              <html>
                <head>
                  <meta charset="utf-8">
                  <style>
                    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
                    .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
                    .status-badge { display: inline-block; padding: 8px 16px; border-radius: 20px; font-weight: bold; color: white; background: ${statusColor}; }
                    .details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
                    .detail-row { padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
                    .detail-row:last-child { border-bottom: none; }
                    .label { font-weight: bold; color: #6b7280; }
                    .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
                  </style>
                </head>
                <body>
                  <div class="container">
                    <div class="header">
                      <h1 style="margin: 0;">Urlaubsverwaltung</h1>
                    </div>
                    <div class="content">
                      <h2>${greeting},</h2>
                      <p>${mainMessage}</p>
                      <div style="text-align: center; margin: 20px 0;">
                        <span class="status-badge">${statusText}</span>
                      </div>
                      <div class="details">
                        ${recipientType !== "admin" && status === "pending" ? `<div class="detail-row"><span class="label">Mitarbeiter:</span> ${employeeName}</div>` : ''}
                        ${recipientType === "admin" ? `<div class="detail-row"><span class="label">Mitarbeiter:</span> ${employeeName}</div>` : ''}
                        <div class="detail-row">
                          <span class="label">Antragstyp:</span> ${requestType}
                        </div>
                        ${startDate ? `<div class="detail-row"><span class="label">Von:</span> ${startDate}</div>` : ''}
                        ${endDate ? `<div class="detail-row"><span class="label">Bis:</span> ${endDate}</div>` : ''}
                        ${reason ? `<div class="detail-row"><span class="label">Grund:</span> ${reason}</div>` : ''}
                        ${status !== "pending" && recipientType !== "admin" ? `<div class="detail-row"><span class="label">Bearbeitet von:</span> ${reviewerName}</div>` : ''}
                      </div>
                      <p style="margin-top: 20px;">
                        ${recipientType === "admin" 
                          ? "Dies ist eine Bestätigung Ihrer Aktion. Die Details wurden im System gespeichert."
                          : status === "approved" 
                          ? "Ihr Antrag wurde genehmigt. Sie können die Details in Ihrem Dashboard einsehen." 
                          : status === "rejected"
                          ? "Ihr Antrag wurde leider abgelehnt. Bei Fragen wenden Sie sich bitte an Ihren Vorgesetzten."
                          : "Bitte überprüfen Sie diesen Antrag im System und genehmigen oder lehnen Sie ihn ab."}
                      </p>
                      <div class="footer">
                        <p>Dies ist eine automatische Benachrichtigung.</p>
                      </div>
                    </div>
                  </div>
                </body>
              </html>
            `,
          });

          // If successful, return the response
          if (response.error) {
            const errorMessage = response.error.message || 'Unknown error';
            
            // If it's a rate limit error and we have retries left, wait and retry
            if (errorMessage.includes('rate_limit') || errorMessage.includes('Too many requests')) {
              if (attempt < maxRetries) {
                console.log(`Rate limit hit, retrying in ${delayMs * attempt}ms (attempt ${attempt}/${maxRetries})`);
                await new Promise(resolve => setTimeout(resolve, delayMs * attempt));
                continue;
              }
            }
            
            throw new Error(errorMessage);
          }
          
          return response;
        } catch (error: any) {
          if (attempt === maxRetries) {
            throw error;
          }
          console.log(`Error on attempt ${attempt}, retrying in ${delayMs * attempt}ms...`);
          await new Promise(resolve => setTimeout(resolve, delayMs * attempt));
        }
      }
    };

    const emailResponse = await sendEmailWithRetry();

    console.log("Resend API response:", JSON.stringify(emailResponse));

    // Check if Resend actually sent the email
    if (emailResponse.error) {
      console.error("Resend error:", emailResponse.error);
      throw new Error(`Resend API error: ${emailResponse.error.message || 'Unknown error'}`);
    }

    if (!emailResponse.data || !emailResponse.data.id) {
      console.error("Invalid Resend response:", emailResponse);
      throw new Error("Resend did not return a valid email ID");
    }

    console.log("Notification email sent successfully. Email ID:", emailResponse.data.id);

    return new Response(JSON.stringify({ 
      success: true, 
      emailId: emailResponse.data.id,
      recipientEmail
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error sending notification:", error);
    console.error("Error details:", JSON.stringify(error, null, 2));
    return new Response(
      JSON.stringify({ 
        error: error.message || "Failed to send notification",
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
