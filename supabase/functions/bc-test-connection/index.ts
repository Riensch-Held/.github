/**
 * BC-Test-Connection Edge Function
 * 
 * Tests the Business Central connection without performing any sync.
 * Only validates OAuth credentials and returns connection status.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    // Create client with SERVICE_ROLE_KEY to bypass RLS
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // Authenticate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Nicht autorisiert', step: 'auth' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create separate client with anon key to verify user
    const authClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { data: { user }, error: userError } = await authClient.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (userError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Benutzer nicht gefunden', step: 'auth' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check admin role
    const { data: userRole, error: roleError } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single();

    if (roleError || !userRole) {
      return new Response(
        JSON.stringify({ success: false, error: 'Admin-Berechtigung erforderlich', step: 'auth' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get BC connection config
    const { data: config, error: configError } = await supabaseClient
      .from('bc_connection_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (configError || !config) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'BC-Konfiguration nicht gefunden. Bitte speichern Sie zuerst die Verbindungseinstellungen.',
          step: 'config',
          details: {
            tenant_id: false,
            client_id: false,
            company_id: false,
          }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate required fields
    const missingFields = [];
    if (!config.tenant_id) missingFields.push('Tenant ID');
    if (!config.client_id) missingFields.push('Client ID');
    if (!config.company_id) missingFields.push('Company ID');

    if (missingFields.length > 0) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: `Fehlende Pflichtfelder: ${missingFields.join(', ')}`,
          step: 'config',
          details: {
            tenant_id: !!config.tenant_id,
            client_id: !!config.client_id,
            company_id: !!config.company_id,
          }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check for client secret
    const clientSecret = Deno.env.get('BC_CLIENT_SECRET');
    if (!clientSecret) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'BC_CLIENT_SECRET nicht konfiguriert. Bitte fügen Sie das Client Secret in den Backend-Secrets hinzu.',
          step: 'secret',
          details: {
            tenant_id: true,
            client_id: true,
            company_id: true,
            client_secret: false,
          }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Testing BC connection:', {
      tenant_id: config.tenant_id,
      client_id: config.client_id,
      environment: config.environment,
      company_id: config.company_id,
    });

    // Step 1: Get OAuth token
    const tokenResponse = await fetch(
      `https://login.microsoftonline.com/${config.tenant_id}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: config.client_id,
          client_secret: clientSecret,
          scope: 'https://api.businesscentral.dynamics.com/.default',
          grant_type: 'client_credentials',
        }),
      }
    );

    if (!tokenResponse.ok) {
      const errorBody = await tokenResponse.text();
      console.error('BC OAuth failed:', errorBody);
      
      let errorMessage = 'OAuth-Authentifizierung fehlgeschlagen';
      try {
        const errorJson = JSON.parse(errorBody);
        if (errorJson.error_description) {
          errorMessage = errorJson.error_description;
        } else if (errorJson.error) {
          errorMessage = `OAuth-Fehler: ${errorJson.error}`;
        }
      } catch (e) {
        errorMessage = `OAuth-Fehler (${tokenResponse.status})`;
      }

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: errorMessage,
          step: 'oauth',
          details: {
            tenant_id: true,
            client_id: true,
            company_id: true,
            client_secret: true,
            oauth: false,
          }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { access_token } = await tokenResponse.json();
    console.log('OAuth token obtained successfully');

    // Step 2: Test API access by fetching company info
    const companyResponse = await fetch(
      `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})`,
      {
        headers: {
          'Authorization': `Bearer ${access_token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!companyResponse.ok) {
      const errorText = await companyResponse.text();
      console.error('BC API access failed:', errorText);
      
      let errorMessage = 'API-Zugriff fehlgeschlagen';
      if (companyResponse.status === 404) {
        errorMessage = 'Company nicht gefunden. Bitte prüfen Sie die Company ID und Umgebung.';
      } else if (companyResponse.status === 401) {
        errorMessage = 'API-Zugriff verweigert. Prüfen Sie die App-Berechtigungen in Azure AD.';
      } else if (companyResponse.status === 403) {
        errorMessage = 'Keine Berechtigung für diese Company. Prüfen Sie die BC-Benutzerrechte.';
      }

      return new Response(
        JSON.stringify({ 
          success: false, 
          error: errorMessage,
          step: 'api',
          details: {
            tenant_id: true,
            client_id: true,
            company_id: true,
            client_secret: true,
            oauth: true,
            api_access: false,
          }
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const companyData = await companyResponse.json();
    console.log('Company data retrieved:', companyData.displayName);

    // Update config with test results
    await supabaseClient
      .from('bc_connection_config')
      .update({
        last_test_at: new Date().toISOString(),
        last_test_success: true,
        company_name: companyData.displayName || config.company_name,
      })
      .eq('id', config.id);

    const duration = Date.now() - startTime;

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Verbindung erfolgreich hergestellt',
        company: {
          id: companyData.id,
          name: companyData.displayName,
          businessProfileId: companyData.businessProfileId,
        },
        environment: config.environment,
        duration_ms: duration,
        details: {
          tenant_id: true,
          client_id: true,
          company_id: true,
          client_secret: true,
          oauth: true,
          api_access: true,
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Test connection error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unerwarteter Fehler bei der Verbindungsprüfung';
    
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: errorMessage,
        step: 'unknown',
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
