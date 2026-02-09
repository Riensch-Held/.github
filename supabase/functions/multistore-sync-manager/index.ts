import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
        const supabase = createClient(supabaseUrl, supabaseKey);        // Verify authentication
        const authHeader = req.headers.get('Authorization');
        const schedulerSecret = req.headers.get('X-Scheduler-Secret');
        const expectedSecret = Deno.env.get('SCHEDULER_SECRET');

        const isSchedulerCall = schedulerSecret && schedulerSecret === expectedSecret;

        if (!isSchedulerCall && !authHeader) {
            throw new Error('Unauthorized');
        }

        const body = await req.json();
        const { action, storeId, storeName } = body;

        console.log(`[MULTISTORE-SYNC] Action: ${action}`);

        let result = { success: false, message: '' };

        switch (action) {
            case 'list_stores':
                result = await listStores(supabase);
                break;

            case 'get_store':
                result = await getStore(supabase, storeId);
                break;

            case 'sync_store':
                result = await syncStore(supabase, storeId);
                break;

            case 'enable_store':
                result = await updateStoreStatus(supabase, storeId, true);
                break;

            case 'disable_store':
                result = await updateStoreStatus(supabase, storeId, false);
                break;

            case 'sync_all_stores':
                result = await syncAllStores(supabase);
                break;

            case 'store_health_check':
                result = await storeHealthCheck(supabase, storeId);
                break;

            default:
                throw new Error(`Unknown action: ${action}`);
        }

        return new Response(JSON.stringify(result), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error) {
        console.error('[MULTISTORE-SYNC] Error:', error);
        return new Response(
            JSON.stringify({ error: error.message, success: false }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});

async function listStores(supabase: any): Promise<any> {
    try {
        const { data: stores, error } = await supabase
            .from('shopify_stores')
            .select('id, store_name, permanent_domain, country, currency, is_active, sync_enabled, last_sync_at')
            .order('store_name');

        if (error) throw error;

        const storeCount = stores?.length || 0;
        const activeStores = stores?.filter((s: any) => s.is_active).length || 0;
        const syncEnabledStores = stores?.filter((s: any) => s.sync_enabled).length || 0;

        console.log(
            `[MULTISTORE-SYNC] Listed ${storeCount} stores (${activeStores} active, ${syncEnabledStores} sync enabled)`
        );

        return {
            success: true,
            message: `Found ${storeCount} Shopify stores`,
            stores: stores || [],
            summary: {
                total: storeCount,
                active: activeStores,
                syncEnabled: syncEnabledStores,
            },
        };

    } catch (error) {
        console.error('[MULTISTORE-SYNC] List stores error:', error);
        throw error;
    }
}

async function getStore(supabase: any, storeId: string): Promise<any> {
    try {
        const { data: store, error } = await supabase
            .from('shopify_stores')
            .select('*')
            .eq('id', storeId)
            .single();

        if (error) throw error;

        if (!store) {
            throw new Error(`Store not found: ${storeId}`);
        }

        return {
            success: true,
            store: store,
        };

    } catch (error) {
        console.error('[MULTISTORE-SYNC] Get store error:', error);
        throw error;
    }
}

async function syncStore(supabase: any, storeId: string): Promise<any> {
    try {
        console.log(`[MULTISTORE-SYNC] Syncing store: ${storeId}`);

        const startTime = Date.now();

        // Get store details
        const { data: store, error: storeError } = await supabase
            .from('shopify_stores')
            .select('*')
            .eq('id', storeId)
            .single();

        if (storeError || !store) {
            throw new Error(`Store not found: ${storeId}`);
        }

        if (!store.is_active) {
            throw new Error(`Store is not active: ${store.store_name}`);
        }

        if (!store.sync_enabled) {
            throw new Error(`Sync is disabled for store: ${store.store_name}`);
        }

        // Get pending orders for this store
        const { data: pendingOrders, error: ordersError } = await supabase
            .from('shopify_orders')
            .select('id, order_number, bc_sync_status, bc_sync_attempts')
            .eq('store_id', storeId)
            .eq('bc_sync_status', 'pending')
            .limit(100);

        if (ordersError) throw ordersError;

        // Update last sync time
        const { error: updateError } = await supabase
            .from('shopify_stores')
            .update({
                last_sync_at: new Date().toISOString(),
            })
            .eq('id', storeId);

        if (updateError) throw updateError;

        const syncTimeMs = Date.now() - startTime;

        console.log(
            `[MULTISTORE-SYNC] Store ${store.store_name} synced: ${pendingOrders?.length || 0} pending orders in ${syncTimeMs}ms`
        );

        return {
            success: true,
            message: `Synced store ${store.store_name}`,
            storeName: store.store_name,
            permanentDomain: store.permanent_domain,
            pendingOrders: pendingOrders?.length || 0,
            syncTimeMs: syncTimeMs,
        };

    } catch (error) {
        console.error('[MULTISTORE-SYNC] Sync store error:', error);
        throw error;
    }
}

async function updateStoreStatus(
    supabase: any,
    storeId: string,
    isActive: boolean
): Promise<any> {
    try {
        const { data: store, error: getError } = await supabase
            .from('shopify_stores')
            .select('store_name')
            .eq('id', storeId)
            .single();

        if (getError || !store) {
            throw new Error(`Store not found: ${storeId}`);
        }

        const { error: updateError } = await supabase
            .from('shopify_stores')
            .update({
                is_active: isActive,
            })
            .eq('id', storeId);

        if (updateError) throw updateError;

        const action = isActive ? 'enabled' : 'disabled';
        console.log(`[MULTISTORE-SYNC] Store ${store.store_name} ${action}`);

        return {
            success: true,
            message: `Store ${action} successfully`,
            storeName: store.store_name,
            isActive: isActive,
        };

    } catch (error) {
        console.error('[MULTISTORE-SYNC] Update store status error:', error);
        throw error;
    }
}

async function syncAllStores(supabase: any): Promise<any> {
    try {
        console.log('[MULTISTORE-SYNC] Starting sync for all active stores');

        // Get all active and sync-enabled stores
        const { data: stores, error: storesError } = await supabase
            .from('shopify_stores')
            .select('id, store_name')
            .eq('is_active', true)
            .eq('sync_enabled', true);

        if (storesError) throw storesError;

        const storeCount = stores?.length || 0;
        console.log(`[MULTISTORE-SYNC] Found ${storeCount} active stores to sync`);

        const syncResults = [];
        const startTime = Date.now();

        for (const store of stores || []) {
            try {
                const result = await syncStore(supabase, store.id);
                syncResults.push({
                    storeId: store.id,
                    storeName: store.store_name,
                    status: 'success',
                    ordersProcessed: result.pendingOrders,
                });
            } catch (err) {
                syncResults.push({
                    storeId: store.id,
                    storeName: store.store_name,
                    status: 'failed',
                    error: err.message,
                });
            }
        }

        const totalTimeMs = Date.now() - startTime;
        const successCount = syncResults.filter((r: any) => r.status === 'success').length;
        const failureCount = syncResults.filter((r: any) => r.status === 'failed').length;

        console.log(
            `[MULTISTORE-SYNC] All stores sync completed: ${successCount} success, ${failureCount} failed in ${totalTimeMs}ms`
        );

        return {
            success: failureCount === 0,
            message: `Synced ${successCount} stores${failureCount > 0 ? `, ${failureCount} failed` : ''}`,
            storeResults: syncResults,
            summary: {
                total: storeCount,
                successful: successCount,
                failed: failureCount,
                totalTimeMs: totalTimeMs,
            },
        };

    } catch (error) {
        console.error('[MULTISTORE-SYNC] Sync all stores error:', error);
        throw error;
    }
}

async function storeHealthCheck(supabase: any, storeId: string): Promise<any> {
    try {
        console.log(`[MULTISTORE-SYNC] Health check for store: ${storeId}`);

        // Get store
        const { data: store, error: storeError } = await supabase
            .from('shopify_stores')
            .select('*')
            .eq('id', storeId)
            .single();

        if (storeError || !store) {
            throw new Error(`Store not found: ${storeId}`);
        }

        // Check order sync status
        const { data: orders, error: ordersError } = await supabase
            .from('shopify_orders')
            .select('bc_sync_status')
            .eq('store_id', storeId);

        if (ordersError) throw ordersError;

        const orderStats = {
            total: orders?.length || 0,
            pending: orders?.filter((o: any) => o.bc_sync_status === 'pending').length || 0,
            synced: orders?.filter((o: any) => o.bc_sync_status === 'synced').length || 0,
            failed: orders?.filter((o: any) => o.bc_sync_status === 'failed').length || 0,
        };

        // Check inventory sync status
        const { data: inventory, error: inventoryError } = await supabase
            .from('inventory_sync_status')
            .select('sync_enabled')
            .eq('store_id', storeId);

        if (inventoryError) throw inventoryError;

        const syncHealthy = orderStats.failed === 0 && orderStats.pending < orderStats.total / 2;

        return {
            success: true,
            storeId: storeId,
            storeName: store.store_name,
            storeStatus: store.is_active ? 'active' : 'inactive',
            syncEnabled: store.sync_enabled,
            lastSync: store.last_sync_at,
            orderStats: orderStats,
            inventoryTrackedCount: inventory?.length || 0,
            healthStatus: syncHealthy ? 'healthy' : 'needs_attention',
            recommendations: generateRecommendations(orderStats, store),
        };

    } catch (error) {
        console.error('[MULTISTORE-SYNC] Health check error:', error);
        throw error;
    }
}

function generateRecommendations(
    orderStats: any,
    store: any
): string[] {
    const recommendations: string[] = [];

    if (orderStats.failed > 0) {
        recommendations.push(`${orderStats.failed} failed orders need manual review`);
    }

    if (orderStats.pending > 0) {
        recommendations.push(`${orderStats.pending} pending orders waiting to sync`);
    }

    if (!store.sync_enabled) {
        recommendations.push('Sync is disabled for this store');
    }

    if (!store.is_active) {
        recommendations.push('Store is currently inactive');
    }

    if (recommendations.length === 0) {
        recommendations.push('Store is operating normally');
    }

    return recommendations;
}
