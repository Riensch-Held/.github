/**
 * Shopify-related TypeScript types
 */

export interface ShopifyOrder {
  id: string;
  shopify_order_id: string;
  order_number: string;
  customer_name: string | null;
  email: string | null;
  phone: string | null;
  total_price: number;
  currency: string;
  financial_status: string | null;
  fulfillment_status: string | null;
  order_date: string;
  line_items: unknown; // JSON from DB
  shipping_address: unknown | null; // JSON from DB
  billing_address: unknown | null; // JSON from DB
  customer_address: unknown | null; // JSON from DB
  bc_sync_status: string;
  bc_sync_attempts: number;
  bc_sync_error: string | null;
  bc_order_number: string | null;
  last_bc_sync_attempt: string | null;
  store_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShopifyLineItem {
  id: string;
  title: string;
  quantity: number;
  price: string;
  sku: string | null;
  variant_id: string | null;
  product_id: string | null;
}

export interface ShopifyAddress {
  first_name?: string;
  last_name?: string;
  company?: string;
  address1?: string;
  address2?: string;
  city?: string;
  province?: string;
  country?: string;
  zip?: string;
  phone?: string;
}

export type ShopifySyncStatus = 'pending' | 'completed' | 'failed';

export interface ShopifyStore {
  id: string;
  store_name: string;
  store_domain: string;
  permanent_domain: string;
  storefront_token: string | null;
  admin_token_secret_name: string | null;
  currency: string;
  country: string;
  is_active: boolean;
  sync_enabled: boolean;
  last_sync_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShopifyOrderStats {
  total: number;
  pending: number;
  completed: number;
  failed: number;
}

export interface CreateShopifyStoreInput {
  store_name: string;
  store_domain?: string;
  permanent_domain: string;
  storefront_token?: string;
  admin_token_secret_name?: string;
  currency?: string;
  country?: string;
}
