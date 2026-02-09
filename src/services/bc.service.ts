/**
 * Business Central Service
 * Handles all BC-related data operations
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
  BCConnectionConfig,
  BCODataConfig,
  BCAPIEndpoint,
  BCSyncSchedule,
  BCSyncLog,
  BCAPICallLog,
  BCDocument,
  BCDocumentType,
  BCSyncConflict,
  BCModule,
  BCSyncEntityType,
} from '@/types/bc.types';

// ============= Connection Config =============

export async function getConnectionConfig(): Promise<
  ServiceResponse<BCConnectionConfig | null>
> {
  try {
    const { data, error } = await supabase
      .from('bc_connection_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return createSuccessResponse(data as BCConnectionConfig | null);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= OData Config =============

export async function getODataConfigs(): Promise<ServiceResponse<BCODataConfig[]>> {
  try {
    const { data, error } = await supabase
      .from('bc_odata_config')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return createSuccessResponse(data as BCODataConfig[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getActiveODataConfig(): Promise<
  ServiceResponse<BCODataConfig | null>
> {
  try {
    const { data, error } = await supabase
      .from('bc_odata_config')
      .select('*')
      .eq('is_active', true)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return createSuccessResponse(data as BCODataConfig | null);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= API Endpoints =============

export async function getAPIEndpoints(
  configId?: string
): Promise<ServiceResponse<BCAPIEndpoint[]>> {
  try {
    let query = supabase
      .from('bc_api_endpoints')
      .select('*')
      .order('endpoint_name', { ascending: true });

    if (configId) {
      query = query.eq('config_id', configId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return createSuccessResponse(data as BCAPIEndpoint[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Sync Operations =============

export async function triggerSync(
  entityType: BCSyncEntityType
): Promise<ServiceResponse<{ synced: number }>> {
  return invokeEdgeFunction('bc-sync', { entityType, syncType: 'incremental' });
}

export async function triggerFullSync(
  entityType: BCSyncEntityType
): Promise<ServiceResponse<{ synced: number }>> {
  return invokeEdgeFunction('bc-sync', { entityType, syncType: 'full' });
}

export async function getSyncLogs(
  params?: PaginationParams & { entityType?: string }
): Promise<ServiceResponse<BCSyncLog[]>> {
  try {
    const limit = params?.limit || 50;
    const page = params?.page || 1;
    const offset = (page - 1) * limit;

    let query = supabase
      .from('bc_sync_logs')
      .select('*')
      .order('started_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (params?.entityType) {
      query = query.eq('entity_type', params.entityType);
    }

    const { data, error } = await query;

    if (error) throw error;
    return createSuccessResponse(data as BCSyncLog[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getSyncSchedules(): Promise<ServiceResponse<BCSyncSchedule[]>> {
  try {
    const { data, error } = await supabase
      .from('bc_sync_schedules')
      .select('*, bc_api_endpoints(*), bc_odata_config(*)')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return createSuccessResponse(data as BCSyncSchedule[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= API Call Logs =============

export async function getAPICallLogs(
  params?: PaginationParams
): Promise<ServiceResponse<BCAPICallLog[]>> {
  try {
    const limit = params?.limit || 100;
    const page = params?.page || 1;
    const offset = (page - 1) * limit;

    const { data, error } = await supabase
      .from('bc_api_call_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return createSuccessResponse(data as BCAPICallLog[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Documents =============

export async function getDocuments(
  params?: PaginationParams
): Promise<ServiceResponse<BCDocument[]>> {
  try {
    const limit = params?.limit || 50;
    const page = params?.page || 1;
    const offset = (page - 1) * limit;

    const { data, error } = await supabase
      .from('bc_documents')
      .select('*, bc_document_types(*)')
      .order('upload_date', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return createSuccessResponse(data as BCDocument[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getDocumentTypes(): Promise<ServiceResponse<BCDocumentType[]>> {
  try {
    const { data, error } = await supabase
      .from('bc_document_types')
      .select('*')
      .eq('is_active', true)
      .order('document_category', { ascending: true });

    if (error) throw error;
    return createSuccessResponse(data as BCDocumentType[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function syncDocumentToBC(
  documentId: string
): Promise<ServiceResponse<{ success: boolean }>> {
  return invokeEdgeFunction('sync-bc-document', { document_id: documentId });
}

// ============= Conflicts =============

export async function getSyncConflicts(
  status?: string
): Promise<ServiceResponse<BCSyncConflict[]>> {
  try {
    let query = supabase
      .from('bc_sync_conflicts')
      .select('*')
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;

    if (error) throw error;
    return createSuccessResponse(data as BCSyncConflict[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function resolveConflict(
  conflictId: string,
  resolution: 'use_bc' | 'use_shopify' | 'manual',
  notes?: string
): Promise<ServiceResponse<BCSyncConflict>> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    const { data, error } = await supabase
      .from('bc_sync_conflicts')
      .update({
        status: 'resolved',
        resolution_action: resolution,
        resolved_by: user?.id,
        resolved_at: new Date().toISOString(),
        notes,
      })
      .eq('id', conflictId)
      .select()
      .single();

    if (error) throw error;
    return createSuccessResponse(data as BCSyncConflict);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// ============= Modules =============

export async function getModules(): Promise<ServiceResponse<BCModule[]>> {
  try {
    const { data, error } = await supabase
      .from('bc_modules')
      .select('*')
      .order('module_category', { ascending: true });

    if (error) throw error;
    return createSuccessResponse(data as BCModule[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

export async function getUserModules(
  userId: string
): Promise<ServiceResponse<BCModule[]>> {
  try {
    const { data: access, error: accessError } = await supabase
      .from('user_bc_access')
      .select('module_key')
      .eq('user_id', userId);

    if (accessError) throw accessError;

    if (!access || access.length === 0) {
      return createSuccessResponse([]);
    }

    const moduleKeys = access.map((a) => a.module_key);
    
    const { data, error } = await supabase
      .from('bc_modules')
      .select('*')
      .in('module_key', moduleKeys)
      .order('module_category', { ascending: true });

    if (error) throw error;
    return createSuccessResponse(data as BCModule[]);
  } catch (error) {
    return createErrorResponse(error);
  }
}

// Export as namespace for cleaner imports
export const bcService = {
  // Connection
  getConnectionConfig,
  // OData
  getODataConfigs,
  getActiveODataConfig,
  // Endpoints
  getAPIEndpoints,
  // Sync
  triggerSync,
  triggerFullSync,
  getSyncLogs,
  getSyncSchedules,
  // API Logs
  getAPICallLogs,
  // Documents
  getDocuments,
  getDocumentTypes,
  syncDocumentToBC,
  // Conflicts
  getSyncConflicts,
  resolveConflict,
  // Modules
  getModules,
  getUserModules,
};
