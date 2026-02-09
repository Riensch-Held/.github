-- Seed production Shopify store records for Europe and North America
-- Note: Storefront access tokens must be provided via the admin UI or environment secrets;
-- this migration will not persist tokens in plain text.
INSERT INTO shopify_stores (
  store_name,
  store_domain,
  permanent_domain,
  storefront_token,
  admin_token_secret_name,
  currency,
  country,
  is_active,
  sync_enabled
) VALUES
  (
    'Finum Shop Europe',
    'finumb2b.eu',
    'finum.myshopify.com',
    null,
    'SHOPIFY_ADMIN_TOKEN_EU',
    'EUR',
    'DE',
    true,
    true
  )
ON CONFLICT (store_domain) DO UPDATE SET
  store_name = EXCLUDED.store_name,
  permanent_domain = EXCLUDED.permanent_domain,
  storefront_token = COALESCE(EXCLUDED.storefront_token, shopify_stores.storefront_token),
  admin_token_secret_name = EXCLUDED.admin_token_secret_name,
  currency = EXCLUDED.currency,
  country = EXCLUDED.country,
  is_active = EXCLUDED.is_active,
  sync_enabled = EXCLUDED.sync_enabled,
  updated_at = now();

INSERT INTO shopify_stores (
  store_name,
  store_domain,
  permanent_domain,
  storefront_token,
  admin_token_secret_name,
  currency,
  country,
  is_active,
  sync_enabled
) VALUES
  (
    'Finum North America Corp',
    'finumb2b.com',
    'finum-north-america.myshopify.com',
    null,
    'SHOPIFY_ADMIN_TOKEN_NA',
    'USD',
    'US',
    true,
    true
  )
ON CONFLICT (store_domain) DO UPDATE SET
  store_name = EXCLUDED.store_name,
  permanent_domain = EXCLUDED.permanent_domain,
  storefront_token = COALESCE(EXCLUDED.storefront_token, shopify_stores.storefront_token),
  admin_token_secret_name = EXCLUDED.admin_token_secret_name,
  currency = EXCLUDED.currency,
  country = EXCLUDED.country,
  is_active = EXCLUDED.is_active,
  sync_enabled = EXCLUDED.sync_enabled,
  updated_at = now();
