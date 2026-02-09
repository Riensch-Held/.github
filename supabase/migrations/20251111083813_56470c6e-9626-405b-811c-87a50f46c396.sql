-- Multi-Store Shopify Configuration
CREATE TABLE IF NOT EXISTS public.shopify_stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_name TEXT NOT NULL,
  store_domain TEXT NOT NULL UNIQUE,
  permanent_domain TEXT NOT NULL UNIQUE,
  storefront_token TEXT,
  admin_token_secret_name TEXT,
  currency TEXT NOT NULL DEFAULT 'EUR',
  country TEXT NOT NULL DEFAULT 'DE',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sync_enabled BOOLEAN NOT NULL DEFAULT true,
  last_sync_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- RLS Policies for shopify_stores
ALTER TABLE public.shopify_stores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage shopify stores"
ON public.shopify_stores
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated users can view active stores"
ON public.shopify_stores
FOR SELECT
TO authenticated
USING (is_active = true);

-- Add store_id to shopify_orders to track which store the order came from
ALTER TABLE public.shopify_orders
ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES public.shopify_stores(id);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_shopify_orders_store_id ON public.shopify_orders(store_id);
CREATE INDEX IF NOT EXISTS idx_shopify_orders_bc_sync_status ON public.shopify_orders(bc_sync_status);

-- Configuration Diagnostics Table
CREATE TABLE IF NOT EXISTS public.integration_diagnostics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  check_type TEXT NOT NULL,
  component TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok', 'warning', 'error')),
  message TEXT NOT NULL,
  details JSONB,
  checked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  checked_by UUID REFERENCES auth.users(id)
);

-- RLS for diagnostics
ALTER TABLE public.integration_diagnostics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage diagnostics"
ON public.integration_diagnostics
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Inventory Sync Logs
CREATE TABLE IF NOT EXISTS public.inventory_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id),
  article_number TEXT NOT NULL,
  source_system TEXT NOT NULL CHECK (source_system IN ('bc', 'shopify', 'manual')),
  old_quantity INTEGER,
  new_quantity INTEGER,
  sync_direction TEXT NOT NULL CHECK (sync_direction IN ('bc_to_shopify', 'shopify_to_bc', 'bc_to_supabase')),
  status TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'failed', 'pending')),
  error_message TEXT,
  synced_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  synced_by UUID REFERENCES auth.users(id)
);

-- RLS for inventory logs
ALTER TABLE public.inventory_sync_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view inventory logs"
ON public.inventory_sync_logs
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can insert inventory logs"
ON public.inventory_sync_logs
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_inventory_sync_logs_article ON public.inventory_sync_logs(article_number);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_logs_synced_at ON public.inventory_sync_logs(synced_at DESC);

-- Update trigger for shopify_stores
CREATE TRIGGER update_shopify_stores_updated_at
  BEFORE UPDATE ON public.shopify_stores
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.shopify_stores IS 'Configuration for multiple Shopify stores (Europe & North America)';
COMMENT ON TABLE public.integration_diagnostics IS 'Diagnostic logs for integration health checks';
COMMENT ON TABLE public.inventory_sync_logs IS 'Audit trail for inventory synchronization';