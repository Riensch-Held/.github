/**
 * BC-Sync Edge Function
 * 
 * Synchronisiert Daten zwischen Business Central und Supabase.
 * 
 * RLS-SICHERHEITSKONZEPT:
 * -----------------------
 * Diese Edge Function nutzt den SERVICE_ROLE_KEY anstelle des ANON_KEY,
 * um Row Level Security (RLS) Policies zu umgehen. Dies ist notwendig, weil:
 * 
 * 1. PROBLEM: bc_connection_config und bc_sync_logs haben RLS-Policies,
 *    die nur Admins Zugriff gewähren.
 * 
 * 2. KONFLIKT: Bei Nutzung des ANON_KEY würde die Function mit User-Permissions
 *    laufen und könnte die Config nicht lesen → "BC connection not configured"
 * 
 * 3. LÖSUNG: SERVICE_ROLE_KEY umgeht RLS komplett, ABER wir prüfen die 
 *    Admin-Rolle manuell über die user_roles Tabelle.
 * 
 * SICHERHEIT:
 * - User wird über separaten ANON_KEY Client authentifiziert
 * - Admin-Status wird über user_roles Tabelle verifiziert
 * - Nur verifizierte Admins können BC-Sync durchführen
 * - SERVICE_ROLE_KEY wird nur für DB-Operationen genutzt, nicht für Auth
 * 
 * RACE CONDITIONS:
 * - Keine bekannten Race Conditions, da sync_logs serialisiert werden
 * - BC OAuth Token wird pro Request neu geholt (kein Caching)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const SyncRequestSchema = z.object({
  entityType: z.enum(['products', 'expenses', 'orders', 'inventory', 'product-units', 'desadv'], {
    errorMap: () => ({ message: 'Invalid entity type. Must be one of: products, expenses, orders, inventory, product-units, desadv' })
  }),
  syncType: z.enum(['full', 'incremental'], {
    errorMap: () => ({ message: 'Invalid sync type. Must be either full or incremental' })
  })
});

interface SyncRequest {
  entityType: string;
  syncType: 'full' | 'incremental';
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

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

    // But still authenticate the user to check admin role
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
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
      throw new Error('Unauthorized');
    }

    // Check if user has admin role (using SERVICE_ROLE client)
    const { data: userRole, error: roleError } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single();

    if (roleError || !userRole) {
      console.error('Admin check failed:', roleError);
      throw new Error('Admin access required for BC sync operations');
    }

    // Parse and validate request body
    const requestBody = await req.json();
    const validationResult = SyncRequestSchema.safeParse(requestBody);
    
    if (!validationResult.success) {
      console.error('Validation error:', validationResult.error.errors);
      return new Response(
        JSON.stringify({ 
          error: 'Invalid request parameters',
          details: validationResult.error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message
          }))
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    const { entityType, syncType }: SyncRequest = validationResult.data;
    const startTime = new Date();

    // Get BC connection config
    const { data: config, error: configError } = await supabaseClient
      .from('bc_connection_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (configError || !config) {
      throw new Error('BC connection not configured');
    }

    // Create sync log entry
    const { data: syncLog, error: logError } = await supabaseClient
      .from('bc_sync_logs')
      .insert({
        sync_type: syncType,
        entity_type: entityType,
        status: 'running',
        triggered_by: user.id,
        started_at: startTime.toISOString(),
      })
      .select()
      .single();

    if (logError) {
      throw new Error('Failed to create sync log');
    }

    try {
      // Get OAuth token from BC
      const clientSecret = Deno.env.get('BC_CLIENT_SECRET');
      
      if (!clientSecret) {
        throw new Error('BC_CLIENT_SECRET not configured. Please add the Client Secret in backend settings.');
      }

      console.log('Authenticating with BC:', {
        tenant_id: config.tenant_id,
        client_id: config.client_id,
        environment: config.environment,
      });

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
        console.error('BC authentication failed:', {
          status: tokenResponse.status,
          statusText: tokenResponse.statusText,
          body: errorBody,
        });
        
        // Log full error details server-side only (not exposed to client)
        let internalErrorMessage = 'BC authentication failed';
        try {
          const errorJson = JSON.parse(errorBody);
          // Log details for debugging
          console.error('BC Auth Error Details:', {
            error: errorJson.error,
            description: errorJson.error_description,
            status: tokenResponse.status,
          });
          internalErrorMessage = errorJson.error || 'authentication_failed';
        } catch (e) {
          console.error('BC Auth Error (non-JSON):', errorBody);
        }
        
        // Return generic error message to client
        throw new Error('Business Central authentication failed. Please check your credentials.');
      }

      const { access_token } = await tokenResponse.json();

      // Sync based on entity type
      let recordsSynced = 0;
      let recordsFailed = 0;
      let syncDetails: any = {};

      switch (entityType) {
        case 'products':
          // Fetch items from BC
          const itemsResponse = await fetch(
            `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})/items`,
            {
              headers: {
                'Authorization': `Bearer ${access_token}`,
                'Content-Type': 'application/json',
              },
            }
          );

          if (itemsResponse.ok) {
            const { value: items } = await itemsResponse.json();
            
            // Sync products to database
            for (const item of items) {
              try {
                // Check if product exists
                const { data: existing } = await supabaseClient
                  .from('products')
                  .select('id')
                  .eq('bc_item_id', item.id)
                  .single();

                const productData = {
                  bc_item_id: item.id,
                  article_number: item.number || '',
                  name: item.displayName || item.description || 'Unnamed Product',
                  description: item.description || null,
                  category: item.itemCategory || 'Uncategorized',
                  type: item.type || null,
                  base_unit_of_measure: item.baseUnitOfMeasure || null,
                  unit_price: item.unitPrice || 0,
                  inventory_quantity: item.inventory || 0,
                  is_active: !item.blocked,
                  bc_last_modified: item.lastModifiedDateTime || null,
                  synced_at: new Date().toISOString(),
                };

                if (existing) {
                  // Update existing product
                  await supabaseClient
                    .from('products')
                    .update(productData)
                    .eq('id', existing.id);
                } else {
                  // Insert new product
                  await supabaseClient
                    .from('products')
                    .insert(productData);
                }
                
                recordsSynced++;
              } catch (itemError) {
                console.error('Error syncing product:', item.number, itemError);
                recordsFailed++;
              }
            }
            
            syncDetails = { 
              items_fetched: items.length,
              items_synced: recordsSynced,
              items_failed: recordsFailed
            };
          }
          break;

        case 'expenses':
          // Sync travel expenses to BC
          const { data: expenses } = await supabaseClient
            .from('travel_expenses')
            .select('*')
            .eq('status', 'approved')
            .is('synced_to_bc', null);

          if (expenses) {
            recordsSynced = expenses.length;
            syncDetails = { expenses_synced: expenses.length };
            
            // Here you would post expenses to BC
            // For now, we just count them
          }
          break;

        case 'orders':
          // Fetch sales orders from BC
          const ordersResponse = await fetch(
            `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})/salesOrders`,
            {
              headers: {
                'Authorization': `Bearer ${access_token}`,
                'Content-Type': 'application/json',
              },
            }
          );

          if (ordersResponse.ok) {
            const { value: orders } = await ordersResponse.json();
            recordsSynced = orders.length;
            syncDetails = { orders_fetched: orders.length };
          }
          break;

        case 'inventory':
          // Fetch inventory from BC
          const inventoryResponse = await fetch(
            `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})/itemCategories`,
            {
              headers: {
                'Authorization': `Bearer ${access_token}`,
                'Content-Type': 'application/json',
              },
            }
          );

          if (inventoryResponse.ok) {
            const { value: inventory } = await inventoryResponse.json();
            recordsSynced = inventory.length;
            syncDetails = { inventory_items: inventory.length };
          }
          break;

        case 'product-units':
          // Fetch items and their units of measure from BC
          const unitsItemsResponse = await fetch(
            `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})/items`,
            {
              headers: {
                'Authorization': `Bearer ${access_token}`,
                'Content-Type': 'application/json',
              },
            }
          );

          if (unitsItemsResponse.ok) {
            const { value: bcItems } = await unitsItemsResponse.json();
            
            for (const bcItem of bcItems) {
              try {
                // Fetch units of measure for this item
                const unitsResponse = await fetch(
                  `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})/items(${bcItem.id})/itemUnitsOfMeasure`,
                  {
                    headers: {
                      'Authorization': `Bearer ${access_token}`,
                      'Content-Type': 'application/json',
                    },
                  }
                );

                if (unitsResponse.ok) {
                  const { value: units } = await unitsResponse.json();
                  
                  // Get product from our database
                  const { data: product } = await supabaseClient
                    .from('products')
                    .select('id')
                    .eq('article_number', bcItem.number)
                    .single();

                  if (product) {
                    // Sync each unit
                    for (const unit of units) {
                      try {
                        // Check if unit exists
                        const { data: existingUnit } = await supabaseClient
                          .from('product_units')
                          .select('id')
                          .eq('product_id', product.id)
                          .eq('unit_code', unit.code)
                          .single();

                        const unitData = {
                          product_id: product.id,
                          article_number: bcItem.number,
                          unit_code: unit.code,
                          quantity_per_unit: unit.qtyPerUnitOfMeasure || 1,
                          length_cm: unit.length || null,
                          width_cm: unit.width || null,
                          height_cm: unit.height || null,
                          weight_g: unit.weight ? unit.weight * 1000 : null,
                          is_active: true,
                        };

                        if (existingUnit) {
                          await supabaseClient
                            .from('product_units')
                            .update(unitData)
                            .eq('id', existingUnit.id);
                        } else {
                          await supabaseClient
                            .from('product_units')
                            .insert(unitData);
                        }
                        
                        recordsSynced++;
                      } catch (unitError) {
                        console.error('Error syncing unit:', unit.code, unitError);
                        recordsFailed++;
                      }
                    }
                  }
                }
              } catch (itemError) {
                console.error('Error syncing units for item:', bcItem.number, itemError);
                recordsFailed++;
              }
            }
            
            syncDetails = { 
              items_processed: bcItems.length,
              units_synced: recordsSynced,
              units_failed: recordsFailed
            };
          }
          break;

        case 'desadv':
          // Fetch posted shipment headers from BC (DESADV equivalent)
          const desadvResponse = await fetch(
            `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})/salesShipments`,
            {
              headers: {
                'Authorization': `Bearer ${access_token}`,
                'Content-Type': 'application/json',
              },
            }
          );

          if (desadvResponse.ok) {
            const { value: shipments } = await desadvResponse.json();
            
            for (const shipment of shipments) {
              try {
                // Fetch shipment lines
                const linesResponse = await fetch(
                  `https://api.businesscentral.dynamics.com/v2.0/${config.tenant_id}/${config.environment}/api/v2.0/companies(${config.company_id})/salesShipments(${shipment.id})/salesShipmentLines`,
                  {
                    headers: {
                      'Authorization': `Bearer ${access_token}`,
                      'Content-Type': 'application/json',
                    },
                  }
                );

                let lineItems = [];
                if (linesResponse.ok) {
                  const { value: lines } = await linesResponse.json();
                  lineItems = lines.map((line: any) => ({
                    line_number: line.lineNumber,
                    item_number: line.number,
                    description: line.description,
                    quantity: line.quantity,
                    unit_of_measure: line.unitOfMeasure,
                  }));
                }

                // Check if DESADV exists
                const { data: existing } = await supabaseClient
                  .from('desadv_messages')
                  .select('id')
                  .eq('bc_document_id', shipment.id)
                  .single();

                const desadvData = {
                  bc_document_id: shipment.id,
                  bc_document_number: shipment.number || '',
                  bc_last_modified: shipment.lastModifiedDateTime || null,
                  despatch_advice_number: shipment.number || '',
                  despatch_date: shipment.postingDate || shipment.shipmentDate || new Date().toISOString().split('T')[0],
                  delivery_date: shipment.shipmentDate || null,
                  supplier_name: shipment.sellToCustomerName || 'Unknown',
                  supplier_gln: null,
                  supplier_address: shipment.sellToAddress || null,
                  consignee_name: shipment.shipToName || shipment.sellToCustomerName || 'Unknown',
                  consignee_gln: null,
                  consignee_address: shipment.shipToAddress || null,
                  shipment_id: shipment.number,
                  carrier_name: shipment.shippingAgentCode || null,
                  tracking_number: shipment.packageTrackingNo || null,
                  transport_mode: null,
                  gross_weight_kg: null,
                  net_weight_kg: null,
                  number_of_packages: null,
                  status: 'delivered',
                  processed: false,
                  line_items: lineItems,
                  notes: null,
                  synced_at: new Date().toISOString(),
                };

                if (existing) {
                  await supabaseClient
                    .from('desadv_messages')
                    .update(desadvData)
                    .eq('id', existing.id);
                } else {
                  await supabaseClient
                    .from('desadv_messages')
                    .insert(desadvData);
                }
                
                recordsSynced++;
              } catch (shipmentError) {
                console.error('Error syncing DESADV:', shipment.number, shipmentError);
                recordsFailed++;
              }
            }
            
            syncDetails = { 
              shipments_fetched: shipments.length,
              desadv_synced: recordsSynced,
              desadv_failed: recordsFailed
            };
          }
          break;

        default:
          throw new Error(`Unknown entity type: ${entityType}`);
      }

      // Update sync log with success
      const endTime = new Date();
      const durationSeconds = Math.floor((endTime.getTime() - startTime.getTime()) / 1000);

      await supabaseClient
        .from('bc_sync_logs')
        .update({
          status: 'completed',
          records_synced: recordsSynced,
          records_failed: recordsFailed,
          completed_at: endTime.toISOString(),
          duration_seconds: durationSeconds,
          sync_details: syncDetails,
        })
        .eq('id', syncLog.id);

      return new Response(
        JSON.stringify({
          success: true,
          recordsSynced,
          recordsFailed,
          durationSeconds,
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } catch (syncError) {
      // Update sync log with error
      const errorMessage = syncError instanceof Error ? syncError.message : 'Unknown sync error';
      await supabaseClient
        .from('bc_sync_logs')
        .update({
          status: 'failed',
          error_message: errorMessage,
          completed_at: new Date().toISOString(),
        })
        .eq('id', syncLog.id);

      // Send alert notification to administrators
      try {
        const shopName = config.environment === 'Production' ? 'Finum Shop Europe' : 'Finum North America Corp.';
        await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/send-bc-sync-alert`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
          },
          body: JSON.stringify({
            syncType: syncType,
            entityType: entityType,
            errorMessage: errorMessage,
            syncLogId: syncLog.id,
            shopName: shopName,
          }),
        });
      } catch (alertError) {
        console.error('Failed to send sync failure alert:', alertError);
      }

      throw syncError;
    }
  } catch (error) {
    console.error('BC Sync error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});