/**
 * Business Central-related TypeScript types
 */

export interface BCConnectionConfig {
  id: string;
  tenant_id: string;
  client_id: string;
  environment: string;
  company_id: string;
  company_name: string | null;
  management_email: string | null;
  shopify_folder_path: string | null;
  is_active: boolean;
  last_test_at: string | null;
  last_test_success: boolean | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface BCODataConfig {
  id: string;
  config_name: string;
  base_url: string;
  company_name: string;
  auth_type: BCAuthType;
  username: string | null;
  client_id: string | null;
  tenant_id: string | null;
  use_ntlm: boolean;
  is_active: boolean;
  is_on_premise: boolean;
  last_tested_at: string | null;
  last_test_success: boolean | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type BCAuthType = 'basic' | 'oauth' | 'ntlm';

export interface BCAPIEndpoint {
  id: string;
  config_id: string | null;
  endpoint_name: string;
  entity_set: string;
  description: string | null;
  table_name: string | null;
  page_type: string | null;
  is_custom: boolean;
  is_active: boolean;
  last_sync_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BCSyncSchedule {
  id: string;
  config_id: string | null;
  endpoint_id: string | null;
  sync_enabled: boolean;
  sync_interval_minutes: number;
  sync_filter: string | null;
  auto_sync: boolean;
  last_sync_at: string | null;
  last_sync_status: string | null;
  last_sync_records: number;
  next_sync_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface BCSyncLog {
  id: string;
  entity_type: string;
  sync_type: string;
  status: BCSyncStatus;
  records_synced: number | null;
  records_failed: number | null;
  error_message: string | null;
  sync_details: Record<string, unknown> | null;
  started_at: string | null;
  completed_at: string | null;
  duration_seconds: number | null;
  triggered_by: string | null;
}

export type BCSyncStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface BCAPICallLog {
  id: string;
  config_id: string | null;
  endpoint_id: string | null;
  method: string;
  endpoint_path: string;
  request_body: Record<string, unknown> | null;
  response_status: number | null;
  response_body: Record<string, unknown> | null;
  error_message: string | null;
  duration_ms: number | null;
  called_by: string | null;
  created_at: string;
}

export interface BCDocument {
  id: string;
  document_type_id: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  uploaded_by: string;
  upload_date: string;
  bc_synced: boolean;
  bc_sync_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface BCDocumentType {
  id: string;
  document_category: string;
  naming_convention: string;
  target_folder_bc: string;
  upload_page: string;
  responsible: string;
  remarks: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BCSyncConflict {
  id: string;
  entity_type: string;
  entity_id: string;
  field_name: string;
  conflict_type: string;
  bc_value: unknown;
  shopify_value: unknown;
  current_value: unknown;
  article_number: string | null;
  product_name: string | null;
  severity: string | null;
  auto_resolvable: boolean | null;
  status: string;
  resolution_action: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BCModule {
  id: string;
  module_key: string;
  module_name: string;
  module_category: string;
  description: string | null;
  icon_name: string | null;
  created_at: string;
}

export type BCSyncEntityType = 
  | 'products'
  | 'inventory'
  | 'product-units'
  | 'desadv'
  | 'orders';
