import { useState, useEffect, useCallback } from 'react';
import { shopifyService } from '@/services';
import type { ShopifyOrder, ShopifyOrderStats } from '@/types';
import { supabase } from '@/integrations/supabase/client';

export function useShopifyOrders(limit = 50) {
  const [orders, setOrders] = useState<ShopifyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await shopifyService.getOrders({ limit });
    
    if (result.success && result.data) {
      setOrders(result.data);
    } else {
      setError(result.error?.message || 'Failed to fetch orders');
    }
    
    setLoading(false);
  }, [limit]);

  const getOrderById = useCallback(async (orderId: string) => {
    const result = await shopifyService.getOrderById(orderId);
    return result;
  }, []);

  const retrySync = useCallback(async (orderId: string) => {
    // Reset status to pending
    await supabase
      .from('shopify_orders')
      .update({ 
        bc_sync_status: 'pending',
        bc_sync_error: null
      })
      .eq('id', orderId);

    // Trigger processing via edge function
    const { data, error } = await supabase.functions.invoke('process-shopify-orders-to-bc', {
      body: { processAll: false }
    });
    
    if (!error) {
      await fetchOrders();
    }
    
    return { success: !error, data, error };
  }, [fetchOrders]);

  // Calculate stats from orders
  const stats: ShopifyOrderStats = {
    total: orders.length,
    pending: orders.filter(o => o.bc_sync_status === 'pending').length,
    completed: orders.filter(o => o.bc_sync_status === 'completed').length,
    failed: orders.filter(o => o.bc_sync_status === 'failed').length,
  };

  // Set up realtime subscription
  useEffect(() => {
    fetchOrders();

    const channel = supabase
      .channel('shopify-orders-hook')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shopify_orders'
        },
        () => {
          fetchOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchOrders]);

  return {
    orders,
    loading,
    error,
    stats,
    refresh: fetchOrders,
    getOrderById,
    retrySync,
  };
}

export function useShopifyOrderStats() {
  const [stats, setStats] = useState<ShopifyOrderStats & { pendingNow: number }>({
    total: 0,
    pending: 0,
    completed: 0,
    failed: 0,
    pendingNow: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadStats = useCallback(async () => {
    setLoading(true);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const result = await shopifyService.getOrders({ limit: 1000 });
    
    if (result.success && result.data) {
      const todayOrders = result.data.filter(
        o => new Date(o.order_date) >= today
      );
      
      setStats({
        total: todayOrders.length,
        pending: todayOrders.filter(o => o.bc_sync_status === 'pending').length,
        completed: todayOrders.filter(o => o.bc_sync_status === 'completed').length,
        failed: todayOrders.filter(o => o.bc_sync_status === 'failed').length,
        pendingNow: todayOrders.filter(o => o.bc_sync_status === 'pending').length,
      });
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return { stats, loading, refresh: loadStats };
}
