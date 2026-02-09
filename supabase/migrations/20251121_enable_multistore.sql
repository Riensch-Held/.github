-- Enable Multi-Store Configuration for Finum B2B Shops
-- Created: 2025-11-21

-- Insert Finum Shop Europe
INSERT INTO public.shopify_stores (
  store_name,
  store_domain,
  permanent_domain,
  currency,
  country,
  is_active,
  sync_enabled,
  created_at,
  created_by
) VALUES (
  'Finum Shop Europe',
  'finumb2b-eu.myshopify.com',
  'finumb2b.eu',
  'EUR',
  'DE',
  true,
  true,
  now(),
  NULL
) ON CONFLICT (permanent_domain) DO NOTHING;

-- Insert Finum North America Corp
INSERT INTO public.shopify_stores (
  store_name,
  store_domain,
  permanent_domain,
  currency,
  country,
  is_active,
  sync_enabled,
  created_at,
  created_by
) VALUES (
  'Finum North America Corp',
  'finumb2b-na.myshopify.com',
  'finumb2b.com',
  'USD',
  'US',
  true,
  true,
  now(),
  NULL
) ON CONFLICT (permanent_domain) DO NOTHING;

-- Keep Riensch & Held test store active for development
UPDATE public.shopify_stores
SET is_active = true, sync_enabled = true
WHERE permanent_domain = 'riensch-und-held-a23w8.myshopify.com'
   OR store_domain = 'riensch-und-held-a23w8.myshopify.com';

-- Verify configuration
SELECT id, store_name, permanent_domain, is_active, sync_enabled
FROM public.shopify_stores
ORDER BY created_at;
