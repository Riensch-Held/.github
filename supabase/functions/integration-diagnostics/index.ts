import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface DiagnosticCheck {
  check_type: string;
  component: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  details?: any;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify admin user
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

    console.log('Starting integration diagnostics...');

    const diagnostics: DiagnosticCheck[] = [];
    let storefrontResolution: Array<{
      store: any;
      hasDatabaseToken: boolean;
      envMatch?: { envName: string; value?: string } | undefined;
    }> = [];
    let adminTokenResolution: Array<{
      store: any;
      matchedSecret?: string;
      searchedSecrets: string[];
    }> = [];

    // 1. Check Shopify Store Configuration
    const { data: stores, error: storesError } = await supabase
      .from('shopify_stores')
      .select('*')
      .eq('is_active', true);

    if (storesError || !stores || stores.length === 0) {
      diagnostics.push({
        check_type: 'configuration',
        component: 'shopify_stores',
        status: 'error',
        message: '❌ Keine aktiven Shopify Stores konfiguriert',
        details: {
          error: storesError?.message,
          required: [
            'Finum Shop Europe (finumb2b.eu)',
            'Finum North America Corp (finumb2b.com)'
          ]
        }
      });
    } else {
      const missingTokens = stores.filter(s => !s.storefront_token || !s.admin_token_secret_name);
      if (missingTokens.length > 0) {
        diagnostics.push({
          check_type: 'configuration',
          component: 'shopify_stores',
          status: 'warning',
          message: `⚠️ ${missingTokens.length} Store(s) haben fehlende Access Tokens`,
          details: { stores: missingTokens.map(s => s.store_name) }
        });
      } else {
        diagnostics.push({
          check_type: 'configuration',
          component: 'shopify_stores',
          status: 'ok',
          message: `✅ ${stores.length} Shopify Store(s) konfiguriert`,
          details: { stores: stores.map(s => s.store_name) }
        });
      }
    }

    // 2. Check Business Central Configuration
    const { data: bcConfig, error: bcError } = await supabase
      .from('bc_connection_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (bcError || !bcConfig) {
      diagnostics.push({
        check_type: 'configuration',
        component: 'business_central',
        status: 'error',
        message: '❌ Keine aktive Business Central Verbindung',
        details: { error: bcError?.message }
      });
    } else {
      const bcClientSecret = Deno.env.get('BC_CLIENT_SECRET');
      if (!bcClientSecret) {
        diagnostics.push({
          check_type: 'configuration',
          component: 'business_central',
          status: 'error',
          message: '❌ BC_CLIENT_SECRET nicht konfiguriert',
          details: { config_id: bcConfig.id }
        });
      } else {
        diagnostics.push({
          check_type: 'configuration',
          component: 'business_central',
          status: 'ok',
          message: '✅ Business Central Verbindung konfiguriert',
          details: { 
            tenant_id: bcConfig.tenant_id,
            environment: bcConfig.environment,
            company_id: bcConfig.company_id
          }
        });
      }
    }

    // 3. Check Shopify Storefront tokens per store (allow env fallbacks)
    if (stores && stores.length > 0) {
      const storefrontEnvFallbacks: Record<string, string[]> = {
        'finumb2b.eu': ['SHOPIFY_STOREFRONT_TOKEN_EU', 'SHOPIFY_STOREFRONT_TOKEN'],
        'finumb2b.com': ['SHOPIFY_STOREFRONT_TOKEN_NA', 'SHOPIFY_STOREFRONT_TOKEN'],
      };

      storefrontResolution = stores.map((store) => {
        const matchedEnv = (storefrontEnvFallbacks[store.store_domain] || [])
          .map((envName) => ({ envName, value: Deno.env.get(envName) }))
          .find((candidate) => !!candidate.value);

        return {
          store,
          hasDatabaseToken: !!store.storefront_token,
          envMatch: matchedEnv,
        };
      });

      const missingStorefronts = storefrontResolution.filter(
        (entry) => !entry.hasDatabaseToken && !entry.envMatch,
      );

      if (missingStorefronts.length > 0) {
        diagnostics.push({
          check_type: 'secrets',
          component: 'shopify_storefront',
          status: 'warning',
          message: `⚠️ ${missingStorefronts.length} Store(s) ohne Storefront Token`,
          details: {
            stores: missingStorefronts.map(({ store }) => ({
              store: store.store_name,
              required: 'Storefront Access Token',
              hint: 'Hinterlegen Sie das Token in der DB (shopify_stores.storefront_token) oder setzen Sie SHOPIFY_STOREFRONT_TOKEN_* als Secret.',
            })),
          },
        });
      } else {
        diagnostics.push({
          check_type: 'secrets',
          component: 'shopify_storefront',
          status: 'ok',
          message: '✅ Storefront Tokens für alle aktiven Stores verfügbar',
          details: {
            resolved: storefrontResolution.map(({ store, hasDatabaseToken, envMatch }) => ({
              store: store.store_name,
              source: hasDatabaseToken ? 'database' : envMatch?.envName,
            })),
          },
        });
      }
    }

    // 4. Check Shopify Admin Access Tokens per store (incl. legacy DevOps secret names)
    if (stores && stores.length > 0) {
      const legacySecretMap: Record<string, string[]> = {
        'finumb2b.eu': ['SHOPIFY_ACCESS_TOKEN_EUROPE', 'SHOPIFY_ACCESS_TOKEN'],
        'finumb2b.com': ['SHOPIFY_ACCESS_TOKEN_NA', 'SHOPIFY_ACCESS_TOKEN']
      };

      adminTokenResolution = stores.map((store) => {
        const candidateSecrets = [
          store.admin_token_secret_name,
          ...(legacySecretMap[store.store_domain] || []),
        ].filter(Boolean) as string[];

        const matchedSecret = candidateSecrets.find((secretName) => !!Deno.env.get(secretName));

        return {
          store,
          matchedSecret,
          searchedSecrets: candidateSecrets,
        };
      });

      const missingAdminTokens = adminTokenResolution.filter((entry) => !entry.matchedSecret);

      if (missingAdminTokens.length > 0) {
        diagnostics.push({
          check_type: 'secrets',
          component: 'shopify',
          status: 'warning',
          message: `⚠️ ${missingAdminTokens.length} Store(s) ohne Admin API Token`,
          details: {
            stores: missingAdminTokens.map(({ store, searchedSecrets }) => ({
              store: store.store_name,
              required_secret: store.admin_token_secret_name || 'SHOPIFY_ACCESS_TOKEN',
              searched: searchedSecrets,
              hint: 'Prüfen Sie DevOps Variable Groups oder Lovable Cloud Secrets für die vorhandenen Shopify Tokens.'
            }))
          }
        });
      }

      const resolvedStores = adminTokenResolution.filter((entry) => !!entry.matchedSecret);
      if (resolvedStores.length > 0 && missingAdminTokens.length === 0) {
        diagnostics.push({
          check_type: 'secrets',
          component: 'shopify',
          status: 'ok',
          message: '✅ Admin API Tokens für alle aktiven Stores konfiguriert',
          details: {
            resolved: resolvedStores.map(({ store, matchedSecret }) => ({
              store: store.store_name,
              secret_used: matchedSecret,
              source_hint: 'Token via DevOps Variable Group oder Backend Secrets gefunden'
            }))
          }
        });
      }
    }

    // 5. Highlight missing Shopify production data fields (per store)
    if (stores && stores.length > 0) {
      const missingShopifyData = stores
        .map((store) => {
          const storefrontEntry = storefrontResolution.find((entry) => entry.store.id === store.id);
          const adminEntry = adminTokenResolution.find((entry) => entry.store.id === store.id);

          const missingPermanentDomain = !store.permanent_domain || store.permanent_domain.trim().length === 0;
          const missingStorefront = !storefrontEntry || (!storefrontEntry.hasDatabaseToken && !storefrontEntry.envMatch);
          const missingAdmin = !adminEntry || !adminEntry.matchedSecret;

          return {
            store: store.store_name,
            missingPermanentDomain,
            missingStorefront,
            missingAdmin,
          };
        })
        .filter((entry) => entry.missingPermanentDomain || entry.missingStorefront || entry.missingAdmin);

      if (missingShopifyData.length > 0) {
        diagnostics.push({
          check_type: 'configuration',
          component: 'shopify_stores_details',
          status: 'warning',
          message: '⚠️ Fehlende Shopify Stammdaten – bitte Domains und Tokens ergänzen',
          details: {
            stores: missingShopifyData.map((entry) => ({
              store: entry.store,
              missing_permanent_domain: entry.missingPermanentDomain,
              missing_storefront_token: entry.missingStorefront,
              missing_admin_api_token: entry.missingAdmin,
              hint: 'Befüllen Sie Permanent Domain, Storefront Access Token und Admin API Token in /bc/shopify → Stores bzw. als Secrets (SHOPIFY_STOREFRONT_TOKEN_*, SHOPIFY_ADMIN_TOKEN_*).'
            })),
          },
        });
      }
    }

    // 6. Check Lovable AI Key
    const lovableKey = Deno.env.get('LOVABLE_API_KEY');
    if (!lovableKey) {
      diagnostics.push({
        check_type: 'secrets',
        component: 'lovable_ai',
        status: 'warning',
        message: '⚠️ LOVABLE_API_KEY fehlt (AI Features deaktiviert)',
        details: { affected: 'AI Order Processing, AI Queries' }
      });
    } else {
      diagnostics.push({
        check_type: 'secrets',
        component: 'lovable_ai',
        status: 'ok',
        message: '✅ LOVABLE_API_KEY konfiguriert'
      });
    }

    // 7. Check MCP server credentials for Lovable-connected tools
    const mcpServers = [
      {
        name: 'Notion',
        component: 'mcp_notion',
        requiredEnvs: ['MCP_NOTION_API_KEY'],
      },
      {
        name: 'Linear',
        component: 'mcp_linear',
        requiredEnvs: ['MCP_LINEAR_API_KEY'],
      },
      {
        name: 'Atlassian',
        component: 'mcp_atlassian',
        requiredEnvs: ['MCP_JIRA_BASE_URL', 'MCP_JIRA_EMAIL', 'MCP_JIRA_API_TOKEN'],
      },
      {
        name: 'SendCloud',
        component: 'sendcloud',
        requiredEnvs: ['SENDCLOUD_API_KEY', 'SENDCLOUD_API_SECRET'],
      },
    ];

    mcpServers.forEach((server) => {
      const missing = server.requiredEnvs.filter((envName) => !Deno.env.get(envName));

      if (missing.length > 0) {
        diagnostics.push({
          check_type: 'secrets',
          component: server.component,
          status: 'warning',
          message: `⚠️ ${server.name} MCP Konfiguration unvollständig`,
          details: { missing_envs: missing },
        });
      } else {
        diagnostics.push({
          check_type: 'secrets',
          component: server.component,
          status: 'ok',
          message: `✅ ${server.name} MCP Secrets gefunden`,
          details: { envs: server.requiredEnvs },
        });
      }
    });

    // 8. Check Pending Orders
    const { data: pendingOrders, error: ordersError } = await supabase
      .from('shopify_orders')
      .select('id, order_number, bc_sync_status, bc_sync_error, bc_sync_attempts')
      .eq('bc_sync_status', 'pending')
      .limit(100);

    if (!ordersError && pendingOrders && pendingOrders.length > 0) {
      const failedOrders = pendingOrders.filter(o => o.bc_sync_attempts >= 3);
      if (failedOrders.length > 0) {
        diagnostics.push({
          check_type: 'data_sync',
          component: 'shopify_orders',
          status: 'error',
          message: `❌ ${failedOrders.length} Bestellung(en) nach 3 Versuchen fehlgeschlagen`,
          details: { 
            failed_orders: failedOrders.slice(0, 5).map(o => ({
              order_number: o.order_number,
              error: o.bc_sync_error
            }))
          }
        });
      }
      
      diagnostics.push({
        check_type: 'data_sync',
        component: 'shopify_orders',
        status: 'warning',
        message: `⚠️ ${pendingOrders.length} Bestellung(en) warten auf BC Sync`,
        details: { pending_count: pendingOrders.length }
      });
    } else {
      diagnostics.push({
        check_type: 'data_sync',
        component: 'shopify_orders',
        status: 'ok',
        message: '✅ Keine ausstehenden Order-Syncs'
      });
    }

    // 9. Check Recent BC Sync Logs
    const { data: recentSyncs, error: syncError } = await supabase
      .from('bc_sync_logs')
      .select('*')
      .eq('status', 'failed')
      .gte('started_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .order('started_at', { ascending: false })
      .limit(10);

    if (!syncError && recentSyncs && recentSyncs.length > 0) {
      diagnostics.push({
        check_type: 'data_sync',
        component: 'bc_sync',
        status: 'warning',
        message: `⚠️ ${recentSyncs.length} BC Sync Fehler in letzten 24h`,
        details: { 
          recent_errors: recentSyncs.map(s => ({
            entity_type: s.entity_type,
            error: s.error_message
          }))
        }
      });
    } else {
      diagnostics.push({
        check_type: 'data_sync',
        component: 'bc_sync',
        status: 'ok',
        message: '✅ Keine BC Sync Fehler in letzten 24h'
      });
    }

    // 10. Check Product-Unit Linkage
    const { data: unlinkedUnits, error: unitsError } = await supabase
      .from('product_units')
      .select('id, article_number')
      .is('product_id', null)
      .limit(100);

    if (!unitsError && unlinkedUnits && unlinkedUnits.length > 0) {
      diagnostics.push({
        check_type: 'data_quality',
        component: 'product_units',
        status: 'warning',
        message: `⚠️ ${unlinkedUnits.length} Product Units ohne verknüpftes Produkt`,
        details: { 
          sample_articles: unlinkedUnits.slice(0, 5).map(u => u.article_number)
        }
      });
    } else {
      diagnostics.push({
        check_type: 'data_quality',
        component: 'product_units',
        status: 'ok',
        message: '✅ Alle Product Units sind verknüpft'
      });
    }

    // 11. Note: Shopify Inventory Sync deaktiviert (Policy)
    diagnostics.push({
      check_type: 'policy',
      component: 'inventory_sync',
      status: 'ok',
      message: '✅ Shopify Inventory Sync deaktiviert (nur Bestelldaten werden synchronisiert)',
      details: { 
        note: 'Lagerbestände in Shopify entsprechen nicht den tatsächlichen Beständen und werden daher ignoriert'
      }
    });

    // Store diagnostics in database
    for (const diagnostic of diagnostics) {
      await supabase
        .from('integration_diagnostics')
        .insert({
          ...diagnostic,
          checked_by: user.id,
          checked_at: new Date().toISOString()
        });
    }

    // Generate Missing Configuration Prompt
    const errors = diagnostics.filter(d => d.status === 'error');
    const warnings = diagnostics.filter(d => d.status === 'warning');
    const success = diagnostics.filter(d => d.status === 'ok');

    let missingConfigPrompt = '';
    if (errors.length > 0 || warnings.length > 0) {
      missingConfigPrompt = `
🔴 FEHLENDE KONFIGURATIONEN (Bitte ergänzen):

${errors.map(e => `❌ ${e.component}: ${e.message}`).join('\n')}

${warnings.length > 0 ? '\n⚠️ WARNUNGEN:\n' + warnings.map(w => `${w.message}`).join('\n') : ''}

📋 BENÖTIGTE AKTIONEN:
${errors.filter(e => e.component === 'shopify_stores').length > 0 ? `
1. Shopify Stores konfigurieren:
   - Gehen Sie zu /bc/shopify
   - Fügen Sie Finum Shop Europe hinzu
   - Fügen Sie Finum North America Corp hinzu
   - Tragen Sie Access Tokens ein
` : ''}
${errors.filter(e => e.component === 'business_central').length > 0 ? `
2. Business Central Verbindung:
   - Gehen Sie zu /admin/d365-connection
   - Konfigurieren Sie Tenant ID, Client ID, Company ID
   - Fügen Sie BC_CLIENT_SECRET in Backend → Secrets hinzu
` : ''}
${errors.filter(e => e.component === 'shopify' && e.check_type === 'secrets').length > 0 ? `
3. Shopify Access Token:
   - Fügen Sie SHOPIFY_ACCESS_TOKEN Secret hinzu
   - Oder konfigurieren Sie Store-spezifische Tokens
` : ''}
`;
    } else {
      missingConfigPrompt = '✅ Alle Integrationen sind korrekt konfiguriert!';
    }

    console.log('Diagnostics complete:', {
      total: diagnostics.length,
      errors: errors.length,
      warnings: warnings.length,
      success: success.length
    });

    return new Response(
      JSON.stringify({
        success: true,
        summary: {
          total_checks: diagnostics.length,
          errors: errors.length,
          warnings: warnings.length,
          ok: success.length
        },
        diagnostics,
        missing_config_prompt: missingConfigPrompt
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Diagnostic error:', error);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: 'Diagnostics failed'
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
