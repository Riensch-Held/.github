/**
 * SendCloud Service
 * Handles all SendCloud shipping-related data operations
 */
import {
  supabase,
  createSuccessResponse,
  createErrorResponse,
  invokeEdgeFunction,
  type ServiceResponse,
  type PaginationParams,
} from './api';
import type {
  SendCloudShipment,
  SendCloudSyncResult,
  CreateLabelInput,
  SendCloudCabinetInventory,
} from '@/types/sendcloud.types';

// ============= Shipments =============

export async function getShipments(
  params?: PaginationParams & { status?: string }
): Promise<ServiceResponse<SendCloudShipment[]>> {
  try {
    const limit = params?.limit || 50;
    const page = params?.page || 1;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('sendcloud_shipments')
      .select('*')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (params?.status) {
      query = query.eq('status', params.status);
    }

    const { data, error } = await query;

    if (error) throw error;
    return createSuccessResponse(data as SendCloudShipment[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getShipmentByOrderNumber(
  orderNumber: string
): Promise<ServiceResponse<SendCloudShipment | null>> {
  try {
    const { data, error } = await supabase
      .from('sendcloud_shipments')
      .select('*')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (error) throw error;
    return createSuccessResponse(data as SendCloudShipment | null);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function syncShipments(): Promise<ServiceResponse<SendCloudSyncResult>> {
  return invokeEdgeFunction('sendcloud-sync', { action: 'sync_shipments' });
}

export async function createLabel(
  input: CreateLabelInput
): Promise<ServiceResponse<SendCloudShipment>> {
  return invokeEdgeFunction('sendcloud-sync', {
    action: 'create_label',
    ...input,
  });
}

export async function getTrackingInfo(
  shipmentId: string
): Promise<ServiceResponse<SendCloudShipment>> {
  return invokeEdgeFunction('sendcloud-sync', {
    action: 'get_tracking',
    shipment_id: shipmentId,
  });
}

// ============= Cabinet Inventory =============

export async function getCabinetInventory(): Promise<
  ServiceResponse<SendCloudCabinetInventory[]>
> {
  try {
    const { data, error } = await supabase
      .from('sendcloud_cabinet_inventory')
      .select('*')
      .order('product_name', { ascending: true });

    if (error) throw error;
    return createSuccessResponse(data as SendCloudCabinetInventory[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getLowStockItems(): Promise<
  ServiceResponse<SendCloudCabinetInventory[]>
> {
  try {
    const { data, error } = await supabase
      .from('sendcloud_cabinet_inventory')
      .select('*')
      .eq('needs_restocking', true)
      .order('current_quantity', { ascending: true });

    if (error) throw error;
    return createSuccessResponse(data as SendCloudCabinetInventory[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function updateCabinetStock(
  itemId: string,
  quantity: number,
  userId: string
): Promise<ServiceResponse<SendCloudCabinetInventory>> {
  try {
    const { data, error } = await supabase
      .from('sendcloud_cabinet_inventory')
      .update({
        current_quantity: quantity,
        last_restocked_at: new Date().toISOString(),
        last_restocked_by: userId,
        last_restocked_quantity: quantity,
      })
      .eq('id', itemId)
      .select()
      .single();

    if (error) throw error;
    return createSuccessResponse(data as SendCloudCabinetInventory);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// Export as namespace for cleaner imports
export const sendcloudService = {
  // Shipments
  getShipments,
  getShipmentByOrderNumber,
  syncShipments,
  createLabel,
  getTrackingInfo,
  // Cabinet Inventory
  getCabinetInventory,
  getLowStockItems,
  updateCabinetStock,
};
