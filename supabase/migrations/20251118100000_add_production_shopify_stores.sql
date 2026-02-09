-- Seed production Shopify store records for Europe and North America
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
    '18b9193a5a66f782da79062e3ff8612f',
    'SHOPIFY_ADMIN_TOKEN_EU',
    'EUR',
    'DE',
    true,
    true
  )
ON CONFLICT (store_domain) DO UPDATE SET
  store_name = EXCLUDED.store_name,
  permanent_domain = EXCLUDED.permanent_domain,
  storefront_token = EXCLUDED.storefront_token,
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
    '9c2c1e7b0d934b5b9e2f4c8a71d9f2a3',
    'SHOPIFY_ADMIN_TOKEN_NA',
    'USD',
    'US',
    true,
    true
  )
ON CONFLICT (store_domain) DO UPDATE SET
  store_name = EXCLUDED.store_name,
  permanent_domain = EXCLUDED.permanent_domain,
  storefront_token = EXCLUDED.storefront_token,
  admin_token_secret_name = EXCLUDED.admin_token_secret_name,
  currency = EXCLUDED.currency,
  country = EXCLUDED.country,
  is_active = EXCLUDED.is_active,
  sync_enabled = EXCLUDED.sync_enabled,
  updated_at = now();
