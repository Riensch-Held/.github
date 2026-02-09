/**
 * Shopify Service
 * Handles all Shopify-related data operations
 */
import {
  supabase,
  createSuccessResponse,
  createErrorResponse,
  invokeEdgeFunction,
  subscribeToTable,
  type ServiceResponse,
  type PaginationParams,
} from './api';
import type {
  ShopifyOrder,
  ShopifyStore,
  ShopifyOrderStats,
  CreateShopifyStoreInput,
} from '@/types/shopify.types';

// ============= Orders =============

export async function getOrders(
  params?: PaginationParams & { status?: string }
): Promise<ServiceResponse<ShopifyOrder[]>> {
  try {
    const limit = params?.limit || 50;
    const page = params?.page || 1;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('shopify_orders')
      .select('*')
      .order('order_date', { ascending: false })
      .range(offset, offset + limit - 1);

    if (params?.status) {
      query = query.eq('bc_sync_status', params.status);
    }

    const { data, error } = await query;

    if (error) throw error;
    return createSuccessResponse(data as ShopifyOrder[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getOrderById(
  orderId: string
): Promise<ServiceResponse<ShopifyOrder>> {
  try {
    const { data, error } = await supabase
      .from('shopify_orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (error) throw error;
    return createSuccessResponse(data as ShopifyOrder);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getOrderStats(): Promise<ServiceResponse<ShopifyOrderStats>> {
  try {
    const { data, error } = await supabase
      .from('shopify_orders')
      .select('bc_sync_status');

    if (error) throw error;

    const orders = data || [];
    const stats: ShopifyOrderStats = {
      total: orders.length,
      pending: orders.filter((o) => o.bc_sync_status === 'pending').length,
      completed: orders.filter((o) => o.bc_sync_status === 'completed').length,
      failed: orders.filter((o) => o.bc_sync_status === 'failed').length,
    };

    return createSuccessResponse(stats);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function retryOrderSync(
  orderId: string
): Promise<ServiceResponse<{ successful: number; failed: number }>> {
  try {
    // Reset status to pending
    const { error: updateError } = await supabase
      .from('shopify_orders')
      .update({
        bc_sync_status: 'pending',
        bc_sync_error: null,
      })
      .eq('id', orderId);

    if (updateError) throw updateError;

    // Trigger processing
    return invokeEdgeFunction('process-shopify-orders-to-bc', {
      processAll: false,
    });
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function syncOrdersFromShopify(): Promise<
  ServiceResponse<{ synced: number; stores_processed: number }>
> {
  return invokeEdgeFunction('sync-shopify-orders');
}

export function subscribeToOrders(
  callback: (order: ShopifyOrder) => void
): () => void {
  return subscribeToTable<ShopifyOrder>('shopify_orders', callback);
}

// ============= Stores =============

export async function getStores(): Promise<ServiceResponse<ShopifyStore[]>> {
  try {
    const { data, error } = await supabase
      .from('shopify_stores')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return createSuccessResponse(data as ShopifyStore[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getActiveStores(): Promise<ServiceResponse<ShopifyStore[]>> {
  try {
    const { data, error } = await supabase
      .from('shopify_stores')
      .select('*')
      .eq('is_active', true)
      .order('store_name', { ascending: true });

    if (error) throw error;
    return createSuccessResponse(data as ShopifyStore[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function createStore(
  input: CreateShopifyStoreInput
): Promise<ServiceResponse<ShopifyStore>> {
  try {
    const { data, error } = await supabase
      .from('shopify_stores')
      .insert([{
        store_name: input.store_name,
        store_domain: input.store_domain || '',
        permanent_domain: input.permanent_domain,
        storefront_token: input.storefront_token || null,
        admin_token_secret_name: input.admin_token_secret_name || null,
        currency: input.currency || 'EUR',
        country: input.country || 'DE',
      }])
      .select()
      .single();

    if (error) throw error;
    return createSuccessResponse(data as ShopifyStore);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function updateStore(
  storeId: string,
  updates: Partial<ShopifyStore>
): Promise<ServiceResponse<ShopifyStore>> {
  try {
    const { data, error } = await supabase
      .from('shopify_stores')
      .update(updates)
      .eq('id', storeId)
      .select()
      .single();

    if (error) throw error;
    return createSuccessResponse(data as ShopifyStore);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function toggleStoreActive(
  storeId: string,
  isActive: boolean
): Promise<ServiceResponse<ShopifyStore>> {
  return updateStore(storeId, { is_active: !isActive });
}

export async function toggleStoreSync(
  storeId: string,
  syncEnabled: boolean
): Promise<ServiceResponse<ShopifyStore>> {
  return updateStore(storeId, { sync_enabled: !syncEnabled });
}

export async function deleteStore(
  storeId: string
): Promise<ServiceResponse<null>> {
  try {
    const { error } = await supabase
      .from('shopify_stores')
      .delete()
      .eq('id', storeId);

    if (error) throw error;
    return createSuccessResponse(null);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// Export as namespace for cleaner imports
export const shopifyService = {
  // Orders
  getOrders,
  getOrderById,
  getOrderStats,
  retryOrderSync,
  syncOrdersFromShopify,
  subscribeToOrders,
  // Stores
  getStores,
  getActiveStores,
  createStore,
  updateStore,
  toggleStoreActive,
  toggleStoreSync,
  deleteStore,
};
