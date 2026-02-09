-- Create table for Shopify orders
CREATE TABLE IF NOT EXISTS public.shopify_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shopify_order_id text UNIQUE NOT NULL,
  order_number text NOT NULL,
  email text,
  phone text,
  total_price numeric NOT NULL,
  currency text NOT NULL,
  financial_status text,
  fulfillment_status text,
  customer_name text,
  customer_address jsonb,
  line_items jsonb NOT NULL,
  shipping_address jsonb,
  billing_address jsonb,
  order_date timestamptz NOT NULL,
  bc_sync_status text DEFAULT 'pending',
  bc_sync_attempts integer DEFAULT 0,
  bc_sync_error text,
  bc_order_number text,
  last_bc_sync_attempt timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_shopify_orders_status ON public.shopify_orders(bc_sync_status);
CREATE INDEX IF NOT EXISTS idx_shopify_orders_date ON public.shopify_orders(order_date DESC);
CREATE INDEX IF NOT EXISTS idx_shopify_orders_shopify_id ON public.shopify_orders(shopify_order_id);

-- Enable RLS
ALTER TABLE public.shopify_orders ENABLE ROW LEVEL SECURITY;

-- Admin can view all orders
CREATE POLICY "Admins can view all Shopify orders"
ON public.shopify_orders FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Admin can insert orders
CREATE POLICY "Admins can insert Shopify orders"
ON public.shopify_orders FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Admin can update orders
CREATE POLICY "Admins can update Shopify orders"
ON public.shopify_orders FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Trigger for updated_at
CREATE TRIGGER set_shopify_orders_updated_at
  BEFORE UPDATE ON public.shopify_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();