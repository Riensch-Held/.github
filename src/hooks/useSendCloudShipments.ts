import { useState, useEffect, useCallback } from 'react';
import { sendcloudService } from '@/services';
import type { SendCloudShipment, SendCloudCabinetInventory } from '@/types';

export function useSendCloudShipments(limit = 50) {
  const [shipments, setShipments] = useState<SendCloudShipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchShipments = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await sendcloudService.getShipments({ limit });
    
    if (result.success && result.data) {
      setShipments(result.data);
    } else {
      setError(result.error?.message || 'Failed to fetch shipments');
    }
    
    setLoading(false);
  }, [limit]);

  const syncShipments = useCallback(async () => {
    setSyncing(true);
    const result = await sendcloudService.syncShipments();
    
    if (result.success) {
      await fetchShipments();
    }
    
    setSyncing(false);
    return result;
  }, [fetchShipments]);

  useEffect(() => {
    fetchShipments();
  }, [fetchShipments]);

  return {
    shipments,
    loading,
    syncing,
    error,
    refresh: fetchShipments,
    syncShipments,
  };
}

export function useSendCloudInventory() {
  const [inventory, setInventory] = useState<SendCloudCabinetInventory[]>([]);
  const [lowStockItems, setLowStockItems] = useState<SendCloudCabinetInventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const [inventoryResult, lowStockResult] = await Promise.all([
      sendcloudService.getCabinetInventory(),
      sendcloudService.getLowStockItems(),
    ]);
    
    if (inventoryResult.success && inventoryResult.data) {
      setInventory(inventoryResult.data);
    }
    
    if (lowStockResult.success && lowStockResult.data) {
      setLowStockItems(lowStockResult.data);
    }
    
    if (!inventoryResult.success) {
      setError(inventoryResult.error?.message || 'Failed to fetch inventory');
    }
    
    setLoading(false);
  }, []);

  const updateStock = useCallback(async (
    itemId: string, 
    quantity: number, 
    userId: string
  ) => {
    const result = await sendcloudService.updateCabinetStock(itemId, quantity, userId);
    
    if (result.success) {
      await fetchInventory();
    }
    
    return result;
  }, [fetchInventory]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  return {
    inventory,
    lowStockItems,
    loading,
    error,
    refresh: fetchInventory,
    updateStock,
  };
}
