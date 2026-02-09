/**
 * SendCloud-related TypeScript types
 */

export interface SendCloudParcelItem {
  description: string;
  quantity: number;
  weight: string;
  value: string;
  hs_code?: string;
  sku?: string;
  product_id?: string;
}

export interface SendCloudShipment {
  id: string;
  sendcloud_shipment_id: string;
  order_number: string;
  parcel_id: string | null;
  shopify_order_id: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  carrier_name: string | null;
  carrier_code: string | null;
  status: string;
  shipment_date: string | null;
  label_url: string | null;
  label_format: string | null;
  estimated_delivery_date: string | null;
  actual_delivery_date: string | null;
  weight_kg: number | null;
  address_to: unknown | null;
  country_from: string | null;
  country_to: string | null;
  currency: string | null;
  shipping_cost: number | null;
  error_message: string | null;
  parcel_items: SendCloudParcelItem[] | unknown | null;
  metadata: unknown | null;
  created_at: string | null;
  updated_at: string | null;
}

export type SendCloudShipmentStatus = 
  | 'pending'
  | 'created'
  | 'ready_to_send'
  | 'shipped'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed'
  | 'returned';

export interface SendCloudDimensions {
  length: number;
  width: number;
  height: number;
}

export interface SendCloudAddress {
  name?: string;
  company?: string;
  address?: string;
  address_2?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  phone?: string;
  email?: string;
}

export interface SendCloudSyncResult {
  synced: number;
  failed: number;
  errors?: string[];
}

export interface CreateLabelInput {
  order_id: string;
  carrier?: string;
  service_point_id?: string;
}

export interface SendCloudCabinetInventory {
  id: string;
  article_number: string;
  product_name: string;
  product_id: string | null;
  current_quantity: number;
  min_quantity: number;
  max_quantity: number;
  unit_of_measure: string;
  location_code: string;
  bin_code: string | null;
  needs_restocking: boolean | null;
  last_restocked_at: string | null;
  last_restocked_by: string | null;
  last_restocked_quantity: number | null;
  created_at: string;
  updated_at: string;
}
