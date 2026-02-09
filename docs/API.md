# API Documentation

## Overview

This document describes the available APIs, endpoints, and how to interact with them.

## Authentication

### User Authentication

All authenticated requests require a JWT token in the Authorization header:

```bash
Authorization: Bearer <jwt_token>
```

Get token via Supabase Auth:

```typescript
import { supabase } from '@/integrations/supabase/client';

// Sign in
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'user@riensch.de',
  password: 'password'
});

// Use data.session.access_token for API calls
```

### Scheduler Authentication

Cron jobs use scheduler secret:

```bash
X-Scheduler-Secret: <scheduler_secret>
```

## Edge Functions

Base URL: `https://flpbqdzarplajsnuutha.supabase.co/functions/v1/`

### Business Central Integration

#### `bc-odata-proxy`

Proxy requests to Business Central OData API with authentication.

**Endpoint**: `/bc-odata-proxy`

**Method**: `POST`

**Auth**: JWT or Scheduler Secret

**Request Body**:
```json
{
  "method": "GET|POST|PATCH|DELETE",
  "endpoint": "/Company('FINUM')/Items",
  "body": {},
  "params": {
    "$filter": "Type eq 'Inventory'",
    "$select": "No,Description,Unit_Price"
  }
}
```

**Response**:
```json
{
  "data": {
    "value": [
      {
        "No": "ITEM001",
        "Description": "Product Name",
        "Unit_Price": 19.99
      }
    ]
  }
}
```

**Example**:
```typescript
const { data, error } = await supabase.functions.invoke('bc-odata-proxy', {
  body: {
    method: 'GET',
    endpoint: '/Company(\'FINUM\')/Items',
    params: {
      '$top': 100,
      '$filter': 'Type eq \'Inventory\''
    }
  }
});
```

---

#### `bc-sync-data`

Manually trigger synchronization of specific entity types from BC.

**Endpoint**: `/bc-sync-data`

**Method**: `POST`

**Auth**: JWT

**Request Body**:
```json
{
  "entity_type": "products|product_units|inventory",
  "force": false
}
```

**Response**:
```json
{
  "success": true,
  "records_synced": 150,
  "sync_log_id": "uuid"
}
```

**Example**:
```typescript
const { data, error } = await supabase.functions.invoke('bc-sync-data', {
  body: {
    entity_type: 'products',
    force: true
  }
});
```

---

#### `bc-inventory-update`

Push quantity changes from Supabase into Business Central.

**Endpoint**: `/bc-inventory-update`

**Method**: `POST`

**Auth**: JWT or Scheduler Secret

**Request Body**:
```json
{
  "item_no": "1000",
  "location_code": "MAIN",
  "quantity": 12,
  "reason": "shopify_delta"
}
```

**Response**:
```json
{
  "success": true,
  "bc_request_id": "GUID",
  "previous_quantity": 10,
  "new_quantity": 12
}
```

**Notes**:
- Uses `bc-odata-proxy` internally to call the BC update action.
- Writes `inventory_sync_logs` entries that reflect the push direction into BC (`supabase_to_bc` for scheduler/manual updates or `shopify_to_bc` when applying a Shopify delta). Only follow-up counter-updates back to Shopify are logged as `bc_to_shopify`.

---

#### `sync-bc-document`

Upload document to Business Central via OData API.

**Endpoint**: `/sync-bc-document`

**Method**: `POST`

**Auth**: JWT

**Request Body**:
```json
{
  "document_id": "uuid",
  "file_path": "path/to/file.pdf"
}
```

**Response**:
```json
{
  "success": true,
  "bc_document_id": "bc-doc-123"
}
```

---

#### `bc-sync-scheduler`

Automated cron job (every 10 minutes) to sync BC data.

**Endpoint**: `/bc-sync-scheduler`

**Method**: `POST`

**Auth**: Scheduler Secret

**No Request Body Required**

**Response**:
```json
{
  "success": true,
  "syncs_completed": 3,
  "logs": [...]
}
```

---

### Shopify Integration

#### `sync-shopify-orders`

Fetch orders from all active Shopify stores.

**Endpoint**: `/sync-shopify-orders`

**Method**: `POST`

**Auth**: JWT or Scheduler Secret

**Request Body** (optional):
```json
{
  "store_id": "uuid",
  "force": false
}
```

**Response**:
```json
{
  "success": true,
  "stores_synced": 2,
  "total_orders": 45,
  "new_orders": 12
}
```

**Example**:
```typescript
const { data, error } = await supabase.functions.invoke('sync-shopify-orders');
```

---

#### `process-shopify-orders-to-bc`

Process Shopify orders and create corresponding BC sales orders using AI.

**Endpoint**: `/process-shopify-orders-to-bc`

**Method**: `POST`

**Auth**: JWT or Scheduler Secret

**Request Body** (optional):
```json
{
  "order_id": "uuid",
  "retry_failed": false
}
```

**Response**:
```json
{
  "success": true,
  "orders_processed": 10,
  "orders_failed": 2,
  "details": [...]
}
```

---

#### `shopify-order-sync-scheduler`

Automated cron job (every 30 minutes) to sync Shopify orders.

**Endpoint**: `/shopify-order-sync-scheduler`

**Method**: `POST`

**Auth**: Scheduler Secret

**No Request Body Required**

---

#### `shopify-inventory-webhook`

Shopify `inventory_items/update` webhook receiver.

**Endpoint**: `/shopify-inventory-webhook`

**Method**: `POST`

**Auth**: HMAC header `X-Shopify-Hmac-Sha256`

**Notes**:
- Accepts raw Shopify webhook payloads and validates signature and store mapping.
- Persists deltas to `inventory_sync_logs` with `source = 'shopify'` for downstream conflict resolution.

**Inventory log directions**:
- `shopify_to_bc` – Shopify webhooks applied to Business Central.
- `supabase_to_bc` – Reconciliation/manual pushes from Supabase into Business Central.
- `bc_to_shopify` – Counter-updates emitted from BC changes back to Shopify when BC is authoritative.

---

#### `inventory-reconciliation-scheduler`

Aligns BC and Shopify quantities on a schedule defined per store.

**Endpoint**: `/inventory-reconciliation-scheduler`

**Method**: `POST`

**Auth**: Scheduler Secret or JWT (admins)

**Request Body (optional overrides)**:
```json
{
  "store_id": "uuid",
  "source_of_truth": "bc",
  "frequency_minutes": 15,
  "dry_run": false
}
```

**Notes**:
- Defaults to `shopify_stores.inventory_source_of_truth` and `inventory_sync_frequency_minutes` when overrides are not provided.
- Detects conflicts and issues counter-updates via `bc-inventory-update` or Shopify Admin API depending on which system is authoritative.

---

### AI Integration

#### `bc-ai-query`

Natural language query to Business Central data using AI.

**Endpoint**: `/bc-ai-query`

**Method**: `POST`

**Auth**: JWT

**Request Body**:
```json
{
  "query": "Show me all products with inventory below 10"
}
```

**Response**:
```json
{
  "success": true,
  "query": "Show me all products...",
  "odata_query": "$filter=Inventory lt 10",
  "results": [...],
  "explanation": "Found 15 products with low inventory"
}
```

**Example**:
```typescript
const { data, error } = await supabase.functions.invoke('bc-ai-query', {
  body: {
    query: 'What are our best selling products this month?'
  }
});
```

---

#### `bc-ai-orchestrator`

AI-powered orchestration for complex multi-step operations.

**Endpoint**: `/bc-ai-orchestrator`

**Method**: `POST`

**Auth**: JWT

**Request Body**:
```json
{
  "task": "reconcile_payments",
  "params": {
    "start_date": "2025-01-01",
    "end_date": "2025-01-31"
  }
}
```

---

### Diagnostics & Monitoring

#### `integration-diagnostics`

Run comprehensive health checks on all integrations.

**Endpoint**: `/integration-diagnostics`

**Method**: `POST`

**Auth**: JWT

**No Request Body Required**

**Response**:
```json
{
  "success": true,
  "checks": [
    {
      "component": "bc_connection",
      "status": "healthy",
      "message": "Connected successfully"
    },
    {
      "component": "shopify_europe",
      "status": "error",
      "message": "Missing access token"
    }
  ],
  "overall_health": "warning"
}
```

---

### Notifications

#### `send-notification`

Send notification to user.

**Endpoint**: `/send-notification`

**Method**: `POST`

**Auth**: Service Role (backend only)

**Request Body**:
```json
{
  "user_id": "uuid",
  "title": "Order Synced",
  "message": "Your Shopify order has been synced to BC",
  "type": "success",
  "related_id": "order-uuid"
}
```

---

## Database REST API

Supabase auto-generates REST API for all tables using PostgREST.

### General Patterns

**Base URL**: `https://flpbqdzarplajsnuutha.supabase.co/rest/v1/`

**Headers**:
```bash
Authorization: Bearer <jwt_token>
apikey: <anon_key>
Content-Type: application/json
```

### Common Operations

#### Select

```typescript
// Get all records
const { data, error } = await supabase
  .from('products')
  .select('*');

// With filters
const { data, error } = await supabase
  .from('products')
  .select('article_number, name, unit_price')
  .eq('is_active', true)
  .gte('unit_price', 10)
  .order('name', { ascending: true })
  .limit(50);

// With joins
const { data, error } = await supabase
  .from('shopify_orders')
  .select(`
    *,
    shopify_stores (
      store_name,
      store_url
    )
  `)
  .eq('bc_sync_status', 'pending');
```

#### Insert

```typescript
const { data, error } = await supabase
  .from('eudr_products')
  .insert([
    {
      article_number: 'ITEM001',
      description: 'Product Name',
      hs_code: '4823',
      cn_code: '482359',
      taric_code: '4823590000'
    }
  ])
  .select();
```

#### Update

```typescript
const { data, error } = await supabase
  .from('bc_documents')
  .update({
    bc_synced: true,
    bc_sync_date: new Date().toISOString()
  })
  .eq('id', documentId)
  .select();
```

#### Delete

```typescript
const { data, error } = await supabase
  .from('bc_sync_conflicts')
  .delete()
  .eq('status', 'resolved');
```

### Realtime Subscriptions

```typescript
const channel = supabase
  .channel('shopify_orders_changes')
  .on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'shopify_orders'
    },
    (payload) => {
      console.log('Order changed:', payload);
    }
  )
  .subscribe();

// Cleanup
channel.unsubscribe();
```

## Rate Limits

- **Edge Functions**: 500 requests/minute per user
- **Database API**: 1000 requests/minute per user
- **Realtime**: 100 concurrent connections

## Error Responses

### Standard Error Format

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "details": {}
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `UNAUTHORIZED` | 401 | Missing or invalid authentication |
| `FORBIDDEN` | 403 | User lacks permission |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 400 | Invalid request parameters |
| `RATE_LIMIT` | 429 | Too many requests |
| `SERVER_ERROR` | 500 | Internal server error |

## Best Practices

1. **Always handle errors gracefully**
   ```typescript
   const { data, error } = await supabase.from('table').select();
   if (error) {
     console.error('Query failed:', error);
     // Show user-friendly message
     return;
   }
   ```

2. **Use pagination for large datasets**
   ```typescript
   const ITEMS_PER_PAGE = 50;
   const { data, error } = await supabase
     .from('products')
     .select('*')
     .range(0, ITEMS_PER_PAGE - 1);
   ```

3. **Optimize queries with select()**
   ```typescript
   // Only fetch needed columns
   .select('id, name, price')
   ```

4. **Use filters server-side**
   ```typescript
   // Filter in database, not in JavaScript
   .eq('status', 'active')
   .gte('created_at', '2025-01-01')
   ```

5. **Cache responses when appropriate**
   ```typescript
   const { data } = await supabase
     .from('products')
     .select('*')
     .cache(3600); // Cache for 1 hour
   ```

## Testing

### cURL Examples

```bash
# Test BC sync
curl -X POST https://flpbqdzarplajsnuutha.supabase.co/functions/v1/bc-sync-data \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"entity_type": "products"}'

# Test Shopify sync
curl -X POST https://flpbqdzarplajsnuutha.supabase.co/functions/v1/sync-shopify-orders \
  -H "X-Scheduler-Secret: YOUR_SECRET"

# Test diagnostics
curl -X POST https://flpbqdzarplajsnuutha.supabase.co/functions/v1/integration-diagnostics \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Postman Collection

Import this JSON into Postman for easy testing:

```json
{
  "info": {
    "name": "Integration System API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "BC Sync Products",
      "request": {
        "method": "POST",
        "header": [
          {
            "key": "Authorization",
            "value": "Bearer {{jwt_token}}"
          }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\"entity_type\": \"products\"}"
        },
        "url": "{{base_url}}/bc-sync-data"
      }
    }
  ]
}
```

---

For security considerations, see [SECURITY.md](./SECURITY.md)
