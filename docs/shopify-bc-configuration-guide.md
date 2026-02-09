# Shopify–Business Central Configuration Guide

This guide captures the end-to-end setup steps and operational checks for the Finum Shopify stores (Europe and North America) and their Business Central integration.

## Step 1: Configure Shopify Stores

Add both stores in `/bc/shopify` → **Stores** so diagnostics do not report "Keine aktiven Shopify Stores konfiguriert".

### Finum Shop Europe
- **Store name:** Finum Shop Europe
- **Store domain:** `finumb2b.eu`
- **Permanent domain:** `__________________.myshopify.com`
- **Storefront token:** `_______________________________`
- **Admin token secret:** `SHOPIFY_ADMIN_TOKEN_EU`
- **Currency:** EUR
- **Country:** DE

### Finum North America Corp
- **Store name:** Finum North America Corp
- **Store domain:** `finumb2b.com`
- **Permanent domain:** `__________________.myshopify.com`
- **Storefront token:** `_______________________________`
- **Admin token secret:** `SHOPIFY_ADMIN_TOKEN_NA`
- **Currency:** USD
- **Country:** US

## Step 2: Add Missing Secrets (Lovable Cloud → Backend → Secrets)

Add any secrets flagged by diagnostics to clear warnings:
- `SHOPIFY_ACCESS_TOKEN` (legacy token, if still needed)
- `SHOPIFY_ADMIN_TOKEN_EU`
- `SHOPIFY_ADMIN_TOKEN_NA`
- `BC_CLIENT_SECRET`
- `BC_ONPREM_PASSWORD` (only for on-prem BC)

## Step 3: Verify Business Central Connection

Open `/admin/d365-connection` and confirm:
- Tenant ID, Client ID, Company ID
- Environment (`Production` or `Sandbox`)
- Connection test passes

## Step 4: Run Manual Syncs

In `/bc/dashboard` trigger:
- **Products** → "Sync starten"
- **Product Units** → "Sync starten"
- **Orders** (if BC Sales Orders exist)
- Review **Sync History** for errors.

## Step 5: Troubleshooting & Known Issues

- **"BC_CLIENT_SECRET nicht konfiguriert"** → Add the secret in **Backend → Secrets**.
- **"Bestellungen erscheinen nicht in BC"** → Query Supabase for failed orders:
  ```sql
  SELECT
    order_number,
    bc_sync_status,
    bc_sync_error,
    bc_sync_attempts
  FROM shopify_orders
  WHERE bc_sync_status = 'failed'
  ORDER BY order_date DESC
  LIMIT 10;
  ```
  - Review `bc_sync_error` for root cause.
  - Ensure Shopify SKUs match BC `article_number` values.
  - Confirm BC Sales Order API availability and customer numbers.
  - Validate AI-generated payloads.
- **"Inventory nicht synchronisiert"** → BC → Supabase works; Shopify ↔ BC not fully implemented. Next steps:
  - Implement inventory update logic.
  - Configure Shopify inventory webhooks.
  - Add conflict resolution for divergent stock levels.

## Success Metrics

- Diagnostics: all checks green; no red errors; only non-critical yellow warnings.
- Shopify orders: `status = completed`, `bc_order_number` populated, `bc_sync_error IS NULL`.
- BC sync logs: `status = completed`, `records_synced > 0`, `error_message IS NULL`.
- Products: `synced_at` ≤ 24h and `inventory_quantity` matches BC.

## Support and Debugging

- Edge Function logs: **Lovable Cloud → Backend → Functions → [Function Name] → Logs**.
- Supabase tables to inspect:
  - `bc_sync_logs`: `SELECT * FROM bc_sync_logs ORDER BY started_at DESC LIMIT 20;`
  - `integration_diagnostics`: `SELECT * FROM integration_diagnostics ORDER BY checked_at DESC LIMIT 20;`
  - `shopify_orders` (failed): `SELECT * FROM shopify_orders WHERE bc_sync_status = 'failed' ORDER BY order_date DESC;`
  - `inventory_sync_logs`: `SELECT * FROM inventory_sync_logs ORDER BY synced_at DESC LIMIT 20;`
- Common errors:
  - "No active BC connection found" → configure BC connection in `/admin/d365-connection`.
  - "SHOPIFY_ACCESS_TOKEN not configured" → add the secret in **Backend → Secrets**.
  - "BC Auth Error: AADSTS700016" → client secret expired or wrong; create a new secret.
  - "AI API error: 429" → rate limit exceeded; increase delay between requests.
  - "AI API error: 402" → Lovable AI credits exhausted; top up under **Settings → Usage**.

## Launch Checklist

Before production rollout ensure:
- Diagnostics pass without errors.
- Both Shopify stores are configured and active.
- All required secrets are present.
- BC connection test succeeds.
- A test order syncs successfully Shopify → BC.
- Products and product units are synced.
- Inventory data is up to date.
- RLS policies verified and admin access configured.

## Phase 2 (Planned Enhancements)

- RAG system for BC reports (Supabase pgvector, document embedding, retrieval pipeline)
- Report generation: UStVA, GuV, Bilanz, customer and vendor reports
- Full inventory bidirectional sync with Shopify webhooks and conflict resolution
- Advanced analytics: sales forecasting, inventory optimization, order pattern recognition, automated reordering

System status: ready for configuration and testing. Next step: run diagnostics and fill any missing configuration.
