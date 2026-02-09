import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@4.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface InvitationRequest {
  email: string;
  employeeName: string;
  department: string;
  isAdmin: boolean;
  appUrl: string;
  temporaryPassword: string;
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

    // Extract JWT token and verify admin role
    const token = authHeader.replace('Bearer ', '');
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    // Verify the user has admin role
    const userResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/has_role`, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'apikey': supabaseServiceKey || '',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ _role: 'admin' })
    });

    if (!userResponse.ok) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Admin access required' }), { 
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }

    const hasAdminRole = await userResponse.json();
    if (!hasAdminRole) {
      return new Response(JSON.stringify({ error: 'Forbidden: Only admins can send invitations' }), { 
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }

    const { 
      email, 
      employeeName, 
      department, 
      isAdmin, 
      appUrl, 
      temporaryPassword
    }: InvitationRequest = await req.json();

    // Input validation and sanitization
    if (!email || !employeeName || !department || !temporaryPassword || !appUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }), 
        { 
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    // Sanitize inputs to prevent injection attacks
    const sanitizedEmail = email.trim().toLowerCase();
    const sanitizedName = employeeName.trim().replace(/[<>]/g, '');
    const sanitizedDepartment = department.trim().replace(/[<>]/g, '');
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(sanitizedEmail) || sanitizedEmail.length > 255) {
      return new Response(
        JSON.stringify({ error: 'Invalid email format' }), 
        { 
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    // Validate name and department length
    if (sanitizedName.length > 100 || sanitizedDepartment.length > 100) {
      return new Response(
        JSON.stringify({ error: 'Name or department too long' }), 
        { 
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    console.log("Sending invitation email");

    const roleText = isAdmin ? "Administrator" : "Mitarbeiter";
    const companyEmail = Deno.env.get("COMPANY_EMAIL") || "onboarding@resend.dev";

    const emailResponse = await resend.emails.send({
      from: `Riensch & Held <${companyEmail}>`,
      to: [email],
      subject: "Riensch & Held Urlaubsverwaltung",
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
              .credentials-box { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
              .credential-row { padding: 10px 0; }
              .label { font-weight: bold; color: #6b7280; display: inline-block; min-width: 140px; }
              .value { color: #1f2937; font-family: 'Courier New', monospace; background: #f3f4f6; padding: 4px 8px; border-radius: 4px; }
              .login-button { display: inline-block; padding: 12px 24px; background: #667eea; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: bold; }
              .login-button:hover { background: #5568d3; }
              .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1 style="margin: 0;">Riensch & Held</h1>
                <p style="margin: 10px 0 0 0;">Urlaubsverwaltung</p>
              </div>
              <div class="content">
                <h2>Sehr geehrte Damen und Herren,</h2>
                <p>Hallo <strong>${employeeName}</strong>,</p>
                <p>
                  Sie wurden eingeladen, die Urlaubsverwaltungs-App von Riensch & Held zu nutzen. 
                  Diese Anwendung ermöglicht Ihnen die einfache Verwaltung Ihrer Urlaubsanträge, 
                  Zeiterfassung und andere wichtige Funktionen.
                </p>
                
                <div class="credentials-box">
                  <h3 style="margin-top: 0;">Ihre Anmeldedaten:</h3>
                  <div class="credential-row">
                    <span class="label">E-Mail-Adresse:</span>
                    <span class="value">${email}</span>
                  </div>
                  <div class="credential-row">
                    <span class="label">Passwort:</span>
                    <span class="value">${temporaryPassword}</span>
                  </div>
                  <div class="credential-row">
                    <span class="label">Abteilung:</span>
                    <span class="value">${department}</span>
                  </div>
                  <div class="credential-row">
                    <span class="label">Rolle:</span>
                    <span class="value">${roleText}</span>
                  </div>
                </div>

                <div style="text-align: center;">
                  <a href="${appUrl}" class="login-button">
                    Zur Anmeldung
                  </a>
                </div>

                <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                  Dies ist eine automatisch generierte E-Mail. Bei Fragen wenden Sie sich bitte an Ihre Personalabteilung.
                </p>

                <div class="footer">
                  <p><strong>Mit freundlichen Grüßen,</strong><br>Riensch & Held Hamburg</p>
                </div>
              </div>
            </div>
          </body>
        </html>
      `,
    });

    console.log("Invitation email sent successfully");

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error sending invitation");
    return new Response(
      JSON.stringify({ error: "Failed to send invitation" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
