import { useState, useEffect, useCallback } from 'react';
import { shopifyService } from '@/services';
import { supabase } from '@/integrations/supabase/client';
import type { ShopifyStore, CreateShopifyStoreInput } from '@/types';

export function useShopifyStores() {
  const [stores, setStores] = useState<ShopifyStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStores = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await shopifyService.getStores();
    
    if (result.success && result.data) {
      setStores(result.data);
    } else {
      setError(result.error?.message || 'Failed to fetch stores');
    }
    
    setLoading(false);
  }, []);

  const createStore = useCallback(async (input: CreateShopifyStoreInput) => {
    const result = await shopifyService.createStore(input);
    
    if (result.success) {
      await fetchStores();
    }
    
    return result;
  }, [fetchStores]);

  const updateStore = useCallback(async (
    storeId: string, 
    updates: Partial<ShopifyStore>
  ) => {
    const result = await shopifyService.updateStore(storeId, updates);
    
    if (result.success) {
      await fetchStores();
    }
    
    return result;
  }, [fetchStores]);

  const deleteStore = useCallback(async (storeId: string) => {
    const result = await shopifyService.deleteStore(storeId);
    
    if (result.success) {
      await fetchStores();
    }
    
    return result;
  }, [fetchStores]);

  const syncOrders = useCallback(async (storeId?: string) => {
    const { data, error } = await supabase.functions.invoke('sync-shopify-orders', {
      body: storeId ? { store_id: storeId } : {}
    });
    return { success: !error, data, error };
  }, []);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  return {
    stores,
    loading,
    error,
    refresh: fetchStores,
    createStore,
    updateStore,
    deleteStore,
    syncOrders,
  };
}
