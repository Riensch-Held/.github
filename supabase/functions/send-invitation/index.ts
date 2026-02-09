import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@4.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface InvitationRequest {
  email: string;
  full_name: string;
  department: string;
  department_type?: string;
  personnel_number?: string;
  is_admin?: boolean;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authentication check
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Missing authentication token' }), { 
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    // Create client with user's JWT to verify identity
    const supabaseUser = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } }
    });
    
    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    
    if (userError || !user) {
      console.error("Auth error:", userError?.message);
      return new Response(JSON.stringify({ error: 'Unauthorized: Invalid token' }), { 
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }
    
    // Check admin role
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    
    const { data: roleData, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();
    
    if (roleError) {
      console.error("Role check error:", roleError.message);
      return new Response(JSON.stringify({ error: 'Authorization check failed' }), { 
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }
    
    if (!roleData) {
      console.log("User is not admin:", user.id);
      return new Response(JSON.stringify({ error: 'Forbidden: Only admins can send invitations' }), { 
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders }
      });
    }

    // Parse request body
    const body: InvitationRequest = await req.json();
    const { email, full_name, department, department_type, personnel_number, is_admin } = body;

    // Validate required fields
    if (!email || !full_name || !department) {
      console.error("Missing required fields:", { email: !!email, full_name: !!full_name, department: !!department });
      return new Response(
        JSON.stringify({ error: 'Missing required fields: email, full_name, and department are required' }), 
        { 
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    // Sanitize inputs
    const sanitizedEmail = email.trim().toLowerCase();
    const sanitizedName = full_name.trim().replace(/[<>]/g, '');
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

    // Get the app URL from request origin or use default
    const origin = req.headers.get('origin') || 'https://riensch-held.lovable.app';
    const appUrl = `${origin}/auth`;

    // Generate a secure invite link using Supabase's magic link feature
    // This is much more secure than sending temporary passwords via email
    const { data: inviteLinkData, error: inviteLinkError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'invite',
      email: sanitizedEmail,
      options: {
        redirectTo: `${origin}/password-reset`,
        data: {
          full_name: sanitizedName,
          department: sanitizedDepartment,
          department_type: department_type || 'administration',
          personnel_number: personnel_number || null,
          is_admin: is_admin || false,
        }
      }
    });

    if (inviteLinkError) {
      console.error("Error generating invite link:", inviteLinkError.message);
      // Check if user already exists
      if (inviteLinkError.message.includes('already') || inviteLinkError.message.includes('exists')) {
        return new Response(
          JSON.stringify({ error: 'Ein Benutzer mit dieser E-Mail existiert bereits' }), 
          { 
            status: 400,
            headers: { "Content-Type": "application/json", ...corsHeaders }
          }
        );
      }
      return new Response(
        JSON.stringify({ error: 'Failed to generate invite link' }), 
        { 
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders }
        }
      );
    }

    // Create profile for the new user
    if (inviteLinkData?.user) {
      const { error: profileError } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: inviteLinkData.user.id,
          full_name: sanitizedName,
          department: sanitizedDepartment,
          department_type: department_type || 'administration',
          personnel_number: personnel_number || null,
        });

      if (profileError) {
        console.error("Error creating profile:", profileError.message);
      }

      // Assign admin role if requested
      if (is_admin) {
        const { error: roleAssignError } = await supabaseAdmin
          .from('user_roles')
          .insert({
            user_id: inviteLinkData.user.id,
            role: 'admin'
          });

        if (roleAssignError) {
          console.error("Error assigning admin role:", roleAssignError.message);
        }
      }
    }

    // Send invitation email with secure magic link (no password exposed)
    console.log("Sending secure invitation email to:", sanitizedEmail);

    const roleText = is_admin ? "Administrator" : "Mitarbeiter";
    const companyEmail = Deno.env.get("COMPANY_EMAIL") || "onboarding@resend.dev";
    
    // The magic link from Supabase - expires in 24 hours by default
    const magicLink = inviteLinkData.properties?.action_link;

    const emailResponse = await resend.emails.send({
      from: `Riensch & Held <${companyEmail}>`,
      to: [sanitizedEmail],
      subject: "Einladung zur Riensch & Held Plattform",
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
              .info-box { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
              .info-row { padding: 10px 0; }
              .label { font-weight: bold; color: #6b7280; display: inline-block; min-width: 140px; }
              .value { color: #1f2937; }
              .login-button { display: inline-block; padding: 16px 32px; background: #667eea; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: bold; font-size: 16px; }
              .login-button:hover { background: #5a67d8; }
              .security-note { background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 6px; margin: 20px 0; }
              .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
              .expiry-notice { color: #dc2626; font-weight: bold; font-size: 14px; margin-top: 15px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1 style="margin: 0;">Riensch & Held</h1>
                <p style="margin: 10px 0 0 0;">Mitarbeiterportal</p>
              </div>
              <div class="content">
                <h2>Willkommen bei Riensch & Held!</h2>
                <p>Hallo <strong>${sanitizedName}</strong>,</p>
                <p>
                  Sie wurden eingeladen, das Mitarbeiterportal von Riensch & Held zu nutzen. 
                  Diese Anwendung ermöglicht Ihnen die einfache Verwaltung Ihrer Urlaubsanträge, 
                  Zeiterfassung und andere wichtige Funktionen.
                </p>
                
                <div class="info-box">
                  <h3 style="margin-top: 0;">Ihre Kontodaten:</h3>
                  <div class="info-row">
                    <span class="label">E-Mail-Adresse:</span>
                    <span class="value">${sanitizedEmail}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">Abteilung:</span>
                    <span class="value">${sanitizedDepartment}</span>
                  </div>
                  <div class="info-row">
                    <span class="label">Rolle:</span>
                    <span class="value">${roleText}</span>
                  </div>
                </div>

                <div class="security-note">
                  <strong>🔒 Sicherer Zugang:</strong> Klicken Sie auf den Button unten, um Ihr Passwort festzulegen und Ihr Konto zu aktivieren. Dieser Link ist aus Sicherheitsgründen nur 24 Stunden gültig.
                </div>

                <div style="text-align: center;">
                  <a href="${magicLink}" class="login-button">
                    Konto aktivieren & Passwort festlegen
                  </a>
                </div>

                <p class="expiry-notice">
                  ⏰ Dieser Aktivierungslink läuft in 24 Stunden ab.
                </p>

                <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                  Falls Sie diese Einladung nicht angefordert haben, können Sie diese E-Mail ignorieren.
                  Bei Fragen wenden Sie sich bitte an Ihre Personalabteilung.
                </p>

                <div class="footer">
                  <p><strong>Mit freundlichen Grüßen,</strong><br>Riensch & Held GmbH & Co. KG</p>
                </div>
              </div>
            </div>
          </body>
        </html>
      `,
    });

    console.log("Secure invitation email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ 
      success: true,
      message: `Sichere Einladung an ${sanitizedEmail} gesendet`
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-invitation:", error.message);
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
