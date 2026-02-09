# 🚀 Quick Start: Using the Three New Tools

## 1️⃣ Multi-Store Configuration Tool

### Purpose
Manage orders/inventory across multiple Shopify stores (Finum Europe, Finum North America, Test)

### Quick Commands

**See all stores:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "list_stores"}'
```

**Response:**
```json
{
  "success": true,
  "stores": [
    {
      "id": "uuid-1",
      "store_name": "Finum Shop Europe",
      "permanent_domain": "finumb2b.eu",
      "is_active": true,
      "sync_enabled": true
    }
  ]
}
```

**Sync specific store:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/multistore-sync-manager \
  -d '{"action": "sync_store", "storeId": "STORE_UUID"}'
```

**Check store health:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/multistore-sync-manager \
  -d '{"action": "store_health_check", "storeId": "STORE_UUID"}'
```

**Sync ALL stores at once:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/multistore-sync-manager \
  -d '{"action": "sync_all_stores"}'
```

---

## 2️⃣ Inventory Sync Orchestrator

### Purpose
Keep inventory in sync between Business Central ↔ Shopify with automatic conflict resolution

### Quick Commands

**Sync specific product:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/inventory-sync-orchestrator \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "sync_product",
    "articleNumber": "PRODUCT-123",
    "sourceOfTruth": "bc"
  }'
```

**Sync ALL products:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/inventory-sync-orchestrator \
  -d '{
    "action": "sync_all",
    "sourceOfTruth": "bc"
  }'
```

**Reconcile conflicts for a product:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/inventory-sync-orchestrator \
  -d '{
    "action": "reconcile",
    "articleNumber": "PRODUCT-123"
  }'
```

**Process sync queue (retry failed items):**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/inventory-sync-orchestrator \
  -d '{"action": "process_queue"}'
```

**Check sync status in Supabase:**
```sql
SELECT
  article_number,
  bc_quantity,
  shopify_quantity,
  supabase_quantity,
  last_bc_sync,
  last_shopify_sync
FROM inventory_sync_status
WHERE article_number LIKE '%PRODUCT%';
```

---

## 3️⃣ RAG System for Reports

### Purpose
Search Business Central documents using AI and auto-generate reports

### Quick Commands

**Search for documents:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/rag-report-generator \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "action": "search_documents",
    "query": "Sales revenue Q4 2024"
  }'
```

**List available report templates:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/rag-report-generator \
  -d '{"action": "list_templates"}'
```

**Generate a report:**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/rag-report-generator \
  -d '{
    "action": "generate_report",
    "templateId": "TEMPLATE_UUID",
    "startDate": "2024-10-01",
    "endDate": "2024-12-31"
  }'
```

**Set up RAG (index documents):**
```bash
curl -X POST https://PROJECT.supabase.co/functions/v1/rag-report-generator \
  -d '{"action": "embed_documents"}'
```

---

## 📊 Monitoring & Troubleshooting

### Check Integration Health

```sql
-- See all recent sync operations
SELECT * FROM inventory_sync_events
ORDER BY created_at DESC
LIMIT 50;

-- Check failed syncs
SELECT * FROM inventory_sync_events
WHERE status = 'failed'
ORDER BY created_at DESC;

-- View inventory conflicts
SELECT * FROM inventory_sync_events
WHERE event_type = 'conflict_detected'
ORDER BY created_at DESC
LIMIT 20;

-- Monitor store sync status
SELECT
  store_name,
  is_active,
  sync_enabled,
  last_sync_at
FROM shopify_stores
ORDER BY store_name;

-- Check pending orders
SELECT
  order_number,
  bc_sync_status,
  bc_sync_attempts,
  bc_sync_error
FROM shopify_orders
WHERE bc_sync_status IN ('pending', 'failed')
ORDER BY order_date DESC
LIMIT 50;
```

---

## 🔄 Scheduled Automation

### Enable Automatic Syncing

Create scheduler tasks in your system:

```javascript
// Sync all stores every 15 minutes
schedule('*/15 * * * *', async () => {
  await fetch('/.../multistore-sync-manager', {
    method: 'POST',
    headers: { 'X-Scheduler-Secret': process.env.SCHEDULER_SECRET },
    body: JSON.stringify({ action: 'sync_all_stores' })
  });
});

// Process inventory queue every 5 minutes
schedule('*/5 * * * *', async () => {
  await fetch('/.../inventory-sync-orchestrator', {
    method: 'POST',
    headers: { 'X-Scheduler-Secret': process.env.SCHEDULER_SECRET },
    body: JSON.stringify({ action: 'process_queue' })
  });
});

// Generate daily reports at 2 AM
schedule('0 2 * * *', async () => {
  await fetch('/.../rag-report-generator', {
    method: 'POST',
    headers: { 'X-Scheduler-Secret': process.env.SCHEDULER_SECRET },
    body: JSON.stringify({
      action: 'generate_report',
      templateId: 'daily-summary-template',
      startDate: yesterday,
      endDate: today
    })
  });
});
```

---

## 📋 Common Scenarios

### Scenario 1: New Shopify Order Comes In
1. `sync-shopify-orders` fetches it (unchanged)
2. `multistore-sync-manager` routes to correct store
3. `process-shopify-orders-to-bc` converts to BC format
4. Order appears in Business Central

### Scenario 2: Inventory Mismatch Detected
1. `inventory-sync-orchestrator` detects BC qty ≠ Shopify qty
2. Logs conflict to `inventory_sync_events`
3. Applies source of truth (BC recommended)
4. Updates both systems
5. Retry queue handles failures

### Scenario 3: Generate Monthly Tax Report
1. `rag-report-generator` searches BC documents
2. Uses AI embeddings to find relevant invoices/receipts
3. Generates report from template
4. Stores in `rag_generated_reports` table
5. Returns formatted report

---

## ⚠️ Important Notes

- **Frequency:** Don't call more than once per minute per function
- **Limits:** Sync operations are limited to 50-100 items per call (for large operations)
- **Retries:** Failed items automatically retry up to 3 times
- **Logging:** All operations logged to respective event tables for audit
- **Permissions:** Must have admin role for all operations

---

## 🆘 Getting Help

If something doesn't work:

1. **Check logs:** View the integration diagnostics table
2. **Review errors:** Check the sync event logs
3. **Verify setup:** Run health checks for each tool
4. **Test individually:** Call each function separately
5. **Check credentials:** Verify Shopify tokens and BC API access

---

**Version:** 1.0
**Last Updated:** November 21, 2025
**Status:** Production Ready
