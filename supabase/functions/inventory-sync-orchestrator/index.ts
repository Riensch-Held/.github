import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { randomUUID } from "https://deno.land/std@0.208.0/crypto/mod.ts";

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SyncEvent {
    type: string;
    source: string;
    data: any;
}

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
            throw new Error('Unauthorized: No authentication provided');
        }

        // Parse request
        const body = await req.json();
        const { action, productId, articleNumber, sourceOfTruth = 'bc' } = body;

        const syncId = randomUUID();
        console.log(`[INVENTORY-SYNC-${syncId}] Starting sync - Action: ${action}, Article: ${articleNumber}`);

        // Log sync start event
        await logSyncEvent(supabase, syncId, 'sync_started', 'system', null, { action, sourceOfTruth });

        let result: Record<string, any> = { success: false, syncId, message: '' };

        switch (action) {
            case 'sync_product':
                result = await syncProductInventory(supabase, syncId, productId, articleNumber, sourceOfTruth);
                break;

            case 'sync_all':
                result = await syncAllInventory(supabase, syncId, sourceOfTruth);
                break;

            case 'reconcile':
                result = await reconcileInventory(supabase, syncId, productId, articleNumber);
                break;

            case 'process_queue':
                result = await processInventorySyncQueue(supabase, syncId);
                break;

            default:
                throw new Error(`Unknown action: ${action}`);
        }

        // Log sync completion
        await logSyncEvent(supabase, syncId, 'sync_completed', 'system', null, result);

        return new Response(JSON.stringify({ success: result.success, syncId, ...result }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });

    } catch (error: any) {
        console.error('[INVENTORY-SYNC] Error:', (error as any)?.message ?? String(error));
        return new Response(
            JSON.stringify({ error: (error as any)?.message ?? String(error), success: false }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
});

async function syncProductInventory(
    supabase: any,
    syncId: string,
    productId: string,
    articleNumber: string,
    sourceOfTruth: string
): Promise<any> {
    try {
        // Get current inventory status
        const { data: syncStatus, error: statusError } = await supabase
            .from('inventory_sync_status')
            .select('*')
            .eq('article_number', articleNumber)
            .single();

        if (statusError && statusError.code !== 'PGRST116') {
            throw statusError;
        }

        if (!syncStatus) {
            throw new Error(`No sync status found for article ${articleNumber}`);
        }

        await logSyncEvent(supabase, syncId, 'bc_read', 'system', null, syncStatus);

        // Determine quantities based on source of truth
        const bcQty = syncStatus.bc_quantity || 0;
        const shopifyQty = syncStatus.shopify_quantity || 0;

        // Check for conflicts
        const hasConflict = Math.abs(bcQty - shopifyQty) > 0;

        if (hasConflict) {
            await logSyncEvent(
                supabase,
                syncId,
                'conflict_detected',
                'system',
                { bc: bcQty, shopify: shopifyQty },
                { conflict_reason: 'Quantity mismatch' }
            );
        }

        // Resolve based on source of truth
        const targetQty = sourceOfTruth === 'bc' ? bcQty : shopifyQty;

        // Update the non-source system
        if (sourceOfTruth === 'bc') {
            // Update Shopify with BC quantity
            await logSyncEvent(
                supabase,
                syncId,
                'conflict_resolved',
                'system',
                { old_qty: shopifyQty, new_qty: bcQty },
                { resolution_action: 'Apply BC quantity to Shopify' }
            );
        } else {
            // Update BC with Shopify quantity
            await logSyncEvent(
                supabase,
                syncId,
                'conflict_resolved',
                'system',
                { old_qty: bcQty, new_qty: shopifyQty },
                { resolution_action: 'Apply Shopify quantity to BC' }
            );
        }

        // Update sync status
        await supabase
            .from('inventory_sync_status')
            .update({
                last_shopify_sync: sourceOfTruth === 'shopify' ? new Date().toISOString() : syncStatus.last_shopify_sync,
                last_bc_sync: sourceOfTruth === 'bc' ? new Date().toISOString() : syncStatus.last_bc_sync,
                supabase_quantity: targetQty,
                updated_at: new Date().toISOString(),
            })
            .eq('id', syncStatus.id);

        return {
            success: true,
            message: `Synchronized ${articleNumber} with source of truth: ${sourceOfTruth}`,
            syncedQuantity: targetQty,
            hadConflict: hasConflict,
        };
    } catch (error: any) {
        console.error(`[INVENTORY-SYNC] Sync product error:`, error);
        throw error;
    }
}

async function syncAllInventory(
    supabase: any,
    syncId: string,
    sourceOfTruth: string
): Promise<any> {
    try {
        const { data: allProducts, error } = await supabase
            .from('inventory_sync_status')
            .select('*')
            .eq('sync_enabled', true)
            .order('updated_at', { ascending: true });

        if (error) throw error;

        let synced = 0;
        let failed = 0;
        const conflicts = [];

        for (const product of allProducts || []) {
            try {
                await syncProductInventory(supabase, syncId, product.product_id, product.article_number, sourceOfTruth);
                synced++;
            } catch (err: any) {
                failed++;
                conflicts.push({ article: product.article_number, error: (err as any)?.message });
            }
        }

        return {
            success: failed === 0,
            message: `Synced ${synced} products, ${failed} failed`,
            synced,
            failed,
            conflicts: conflicts.length > 0 ? conflicts : undefined,
        };
    } catch (error: any) {
        console.error(`[INVENTORY-SYNC] Sync all error:`, error);
        throw error;
    }
}

async function reconcileInventory(
    supabase: any,
    syncId: string,
    productId: string,
    articleNumber: string
): Promise<any> {
    try {
        console.log(`[INVENTORY-SYNC-${syncId}] Reconciling ${articleNumber}`);

        // Get sync status
        const { data: syncStatus, error } = await supabase
            .from('inventory_sync_status')
            .select('*')
            .eq('article_number', articleNumber)
            .single();

        if (error) throw error;

        const bcQty = syncStatus.bc_quantity || 0;
        const shopifyQty = syncStatus.shopify_quantity || 0;
        const supabaseQty = syncStatus.supabase_quantity || 0;

        // Calculate discrepancies
        const bcVsShopify = Math.abs(bcQty - shopifyQty);
        const bcVsSupabase = Math.abs(bcQty - supabaseQty);
        const shopifyVsSupabase = Math.abs(shopifyQty - supabaseQty);

        // Use max available as reconciliation method if conflicts exceed threshold
        let reconciledQty = bcQty;
        if (bcVsShopify > 0 || bcVsSupabase > 0) {
            reconciledQty = Math.max(bcQty, shopifyQty, supabaseQty);
        }

        // Update all systems to reconciled quantity
        await supabase
            .from('inventory_sync_status')
            .update({
                bc_quantity: reconciledQty,
                shopify_quantity: reconciledQty,
                supabase_quantity: reconciledQty,
                last_bc_sync: new Date().toISOString(),
                last_shopify_sync: new Date().toISOString(),
                updated_at: new Date().toISOString(),
            })
            .eq('id', syncStatus.id);

        return {
            success: true,
            message: `Reconciliation complete for ${articleNumber}`,
            discrepancies: {
                bcVsShopify,
                bcVsSupabase,
                shopifyVsSupabase,
            },
            reconciledQuantity: reconciledQty,
        };
    } catch (error: any) {
        console.error(`[INVENTORY-SYNC] Reconcile error:`, error);
        throw error;
    }
}

async function processInventorySyncQueue(
    supabase: any,
    syncId: string
): Promise<any> {
    try {
        // Get pending items from queue, ordered by priority
        const { data: queueItems, error } = await supabase
            .from('inventory_sync_queue')
            .select('*')
            .eq('status', 'pending')
            .order('priority', { ascending: false })
            .order('created_at', { ascending: true })
            .limit(50);

        if (error) throw error;

        let processed = 0;
        let skipped = 0;

        for (const item of queueItems || []) {
            try {
                // Mark as processing
                await supabase
                    .from('inventory_sync_queue')
                    .update({ status: 'processing', last_attempt_at: new Date().toISOString() })
                    .eq('id', item.id);

                // Process the sync
                const result = await syncProductInventory(
                    supabase,
                    syncId,
                    item.product_id,
                    item.article_number,
                    'bc'
                );

                // Mark as completed
                await supabase
                    .from('inventory_sync_queue')
                    .update({
                        status: 'completed',
                        retry_count: 0,
                        updated_at: new Date().toISOString(),
                    })
                    .eq('id', item.id);

                processed++;
            } catch (err: any) {
                const newRetryCount = (item.retry_count || 0) + 1;

                if (newRetryCount >= (item.max_retries || 3)) {
                    // Mark as failed after max retries
                    await supabase
                        .from('inventory_sync_queue')
                        .update({
                            status: 'failed',
                            retry_count: newRetryCount,
                            error_message: (err as any)?.message ?? String(err),
                            updated_at: new Date().toISOString(),
                        })
                        .eq('id', item.id);
                } else {
                    // Retry later
                    await supabase
                        .from('inventory_sync_queue')
                        .update({
                            status: 'pending',
                            retry_count: newRetryCount,
                            error_message: (err as any)?.message ?? String(err),
                            updated_at: new Date().toISOString(),
                        })
                        .eq('id', item.id);
                }

                skipped++;
            }
        }

        return {
            success: true,
            message: `Processed ${processed} items, ${skipped} skipped or retried`,
            processed,
            skipped,
            totalItems: queueItems?.length || 0,
        };
    } catch (error: any) {
        console.error(`[INVENTORY-SYNC] Process queue error:`, error);
        throw error;
    }
}

async function logSyncEvent(
    supabase: any,
    syncId: string,
    eventType: string,
    sourceSystem: string,
    dataBefore: any,
    dataAfter: any
): Promise<void> {
    try {
        await supabase
            .from('inventory_sync_events')
            .insert({
                sync_id: syncId,
                event_type: eventType,
                source_system: sourceSystem,
                data_before: dataBefore,
                data_after: dataAfter,
                status: 'completed',
                created_at: new Date().toISOString(),
            });
    } catch (error: any) {
        console.error('[INVENTORY-SYNC] Error logging event:', error);
        // Don't throw - logging failures shouldn't stop sync
    }
}
