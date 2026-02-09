# Architecture Documentation

## System Overview

The Integration System is a full-stack application built on modern web technologies, designed to bridge multiple enterprise systems including Microsoft Dynamics 365 Business Central, Shopify, and EUDR compliance platforms.

## Technology Stack

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type-safe JavaScript
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Component library
- **TanStack Query** - Data fetching and caching
- **Zustand** - State management
- **React Router** - Client-side routing

### Backend
- **Supabase** - Backend-as-a-Service
  - PostgreSQL 15 - Relational database
  - PostgREST - Auto-generated REST API
  - Edge Functions - Serverless functions (Deno runtime)
  - Storage - File storage with CDN
  - Auth - Authentication and authorization
  - Realtime - WebSocket subscriptions

### External Integrations
- **Microsoft Dynamics 365 Business Central** - ERP system
- **Shopify** - E-commerce platforms (2 stores)
- **SendCloud** - Shipping management
- **n8n** - Workflow automation (optional)

## Architecture Patterns

### 1. Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Frontend (React)                        │
│  ┌────────────┐  ┌──────────────┐  ┌───────────────────┐   │
│  │ Components │→ │ TanStack     │→ │ Supabase Client   │   │
│  │            │← │ Query        │← │                   │   │
│  └────────────┘  └──────────────┘  └───────────────────┘   │
└────────────────────────────────┬────────────────────────────┘
                                  │ HTTP/WebSocket
┌─────────────────────────────────▼────────────────────────────┐
│                    Supabase Backend                           │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              PostgreSQL Database                      │   │
│  │  ┌──────────┐ ┌──────────┐ ┌─────────────────────┐  │   │
│  │  │  Tables  │ │   RLS    │ │   Triggers/         │  │   │
│  │  │          │ │ Policies │ │   Functions         │  │   │
│  │  └──────────┘ └──────────┘ └─────────────────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │           Edge Functions (Deno)                       │   │
│  │  ┌────────────┐ ┌──────────┐ ┌──────────────────┐   │   │
│  │  │ BC Sync    │ │ Shopify  │ │ AI Processing    │   │   │
│  │  │ Scheduler  │ │ Sync     │ │ (Lovable AI)     │   │   │
│  │  └────────────┘ └──────────┘ └──────────────────┘   │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────┬──────────────┬───────────────────────────┘
                    │              │
        ┌───────────▼──────┐  ┌───▼────────────┐
        │ Business Central │  │ Shopify Stores │
        │    (REST API)    │  │   (GraphQL)    │
        └──────────────────┘  └────────────────┘
```

### 2. Security Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    Security Layers                        │
├──────────────────────────────────────────────────────────┤
│ 1. Authentication (Supabase Auth)                        │
│    - JWT tokens                                           │
│    - Email/password authentication                        │
│    - Auto-confirm for internal users                      │
├──────────────────────────────────────────────────────────┤
│ 2. Row-Level Security (RLS)                              │
│    - Policy per table                                     │
│    - auth.uid() validation                                │
│    - Role-based access control                            │
├──────────────────────────────────────────────────────────┤
│ 3. SECURITY DEFINER Functions                            │
│    - Controlled RLS bypass                                │
│    - Input validation                                     │
│    - Ownership verification                               │
├──────────────────────────────────────────────────────────┤
│ 4. API Authentication                                     │
│    - JWT for user requests                                │
│    - SCHEDULER_SECRET for cron jobs                       │
│    - API keys for external services                       │
├──────────────────────────────────────────────────────────┤
│ 5. Error Sanitization                                     │
│    - Generic error messages to client                     │
│    - Detailed logs server-side                            │
│    - No stack traces in production                        │
└──────────────────────────────────────────────────────────┘
```

### 3. Integration Architecture

#### Business Central Integration

```
┌─────────────────────────────────────────────────────────┐
│              Business Central Integration                │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  ┌──────────────────────────────────────────────────┐  │
│  │         BC-to-Supabase (Pull Pattern)            │  │
│  │                                                    │  │
│  │  1. bc-sync-scheduler (Cron: every 10 min)       │  │
│  │  2. Fetch from BC OData API                       │  │
│  │  3. Store in bc_synced_data table                 │  │
│  │  4. Log in bc_sync_logs                           │  │
│  └──────────────────────────────────────────────────┘  │
│                                                           │
│  ┌──────────────────────────────────────────────────┐  │
│  │        Supabase-to-BC (Push Pattern)             │  │
│  │                                                    │  │
│  │  1. User uploads document                         │  │
│  │  2. Store in Supabase Storage                     │  │
│  │  3. sync-bc-document converts to base64          │  │
│  │  4. POST to BC OData API                          │  │
│  │  5. Update bc_synced flag                         │  │
│  └──────────────────────────────────────────────────┘  │
│                                                           │
│  ┌──────────────────────────────────────────────────┐  │
│  │         BC Webhooks (Push Notification)          │  │
│  │                                                    │  │
│  │  1. BC sends change notification                  │  │
│  │  2. bc-webhook-receiver validates                │  │
│  │  3. Queue sync for changed entity                 │  │
│  │  4. Log in bc_webhook_logs                        │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

#### Shopify Integration

```
┌─────────────────────────────────────────────────────────┐
│               Shopify Integration                        │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  ┌──────────────────────────────────────────────────┐  │
│  │      Multi-Store Order Sync (Pull Pattern)       │  │
│  │                                                    │  │
│  │  1. shopify-order-sync-scheduler (30 min)        │  │
│  │  2. Iterate shopify_stores table                 │  │
│  │  3. Fetch orders per store (REST API)            │  │
│  │  4. Store in shopify_orders with store_id        │  │
│  └──────────────────────────────────────────────────┘  │
│                                                           │
│  ┌──────────────────────────────────────────────────┐  │
│  │     AI-Powered Order Processing                   │  │
│  │                                                    │  │
│  │  1. Fetch unprocessed Shopify orders             │  │
│  │  2. Lovable AI transforms to BC format           │  │
│  │     (google/gemini-2.5-flash)                     │  │
│  │  3. POST to BC Sales Order API                    │  │
│  │  4. Update bc_sync_status in shopify_orders      │  │
│  └──────────────────────────────────────────────────┘  │
│                                                           │
│  ┌──────────────────────────────────────────────────┐  │
│  │        Product Inventory Sync                     │  │
│  │                                                    │  │
│  │  ✅  Shopify `inventory_items/update` webhooks    │  │
│  │      push stock deltas into `inventory_sync_logs` │  │
│  │  ✅  BC outbound inventory API exposed via        │  │
│  │      `bc-odata-proxy` for quantity updates        │  │
│  │  ✅  Conflict resolver applies source-of-truth    │  │
│  │      policy (Shopify or BC) per store             │  │
│  │  ✅  Scheduled reconciliation aligns quantities   │  │
│  │      using configured sync frequency              │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

#### Inventory Synchronization Flow

- **Inbound (Shopify → Supabase)**: Shopify `inventory_items/update` webhooks hit the `shopify-inventory-webhook` edge function, which validates HMAC signatures, normalizes payloads, and writes deltas to `inventory_sync_logs` with `source = 'shopify'` and `direction = 'shopify_to_bc'`.
- **Outbound (Supabase → Business Central)**: The `bc-odata-proxy` function now exposes a `POST /Company('{company}')/items('{itemNo}')/updateInventory` proxy that accepts `{ quantity, location }` payloads and propagates the change to BC while logging the previous and new quantities with `inventory_sync_logs.direction = 'supabase_to_bc'` (or `shopify_to_bc` when applying a Shopify delta).
- **Conflict Resolution**: A deterministic resolver compares the incoming delta with the last-known quantity snapshot and applies the per-store `inventory_source_of_truth` setting (`shopify` or `bc`). When conflicts are detected, the resolver defers to the configured source, writes a `status = 'conflict_resolved'` entry to `inventory_sync_logs`, and queues a counter-update to the non-source system.
- **Scheduled Reconciliation**: A `inventory-reconciliation-scheduler` job runs at the configured sync frequency (default 30 minutes) to align Shopify and BC quantities. The scheduler reads store-level settings (`inventory_sync_frequency_minutes`, `inventory_source_of_truth`) and issues push or pull operations accordingly to eliminate drift.

### 4. Database Schema Design

Key design principles:

1. **Normalization**: Tables follow 3NF
2. **Timestamps**: All tables have `created_at` and `updated_at`
3. **UUID Primary Keys**: Better for distributed systems
4. **JSONB for flexibility**: Complex data in JSON columns
5. **Foreign Keys**: Maintain referential integrity
6. **Indexes**: Optimize common queries

Example table structure:

```sql
CREATE TABLE shopify_orders (
  -- Identity
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shopify_order_id TEXT UNIQUE NOT NULL,
  store_id UUID REFERENCES shopify_stores(id),
  
  -- Order data
  order_number TEXT NOT NULL,
  order_date TIMESTAMPTZ NOT NULL,
  customer_name TEXT,
  line_items JSONB NOT NULL,
  total_price NUMERIC NOT NULL,
  currency TEXT NOT NULL,
  
  -- BC sync tracking
  bc_sync_status TEXT,
  bc_sync_attempts INTEGER DEFAULT 0,
  bc_sync_error TEXT,
  bc_order_number TEXT,
  last_bc_sync_attempt TIMESTAMPTZ,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for performance
CREATE INDEX idx_shopify_orders_store_id ON shopify_orders(store_id);
CREATE INDEX idx_shopify_orders_bc_sync_status ON shopify_orders(bc_sync_status);
CREATE INDEX idx_shopify_orders_order_date ON shopify_orders(order_date DESC);

-- RLS policies
ALTER TABLE shopify_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view orders"
  ON shopify_orders FOR SELECT
  USING (auth.uid() IS NOT NULL);
```

## Scheduled Jobs

All cron jobs run on Supabase Edge Functions using `pg_cron`:

| Function | Schedule | Purpose |
|----------|----------|---------|
| `bc-sync-scheduler` | Every 10 minutes | Sync BC data to Supabase |
| `shopify-order-sync-scheduler` | Every 30 minutes | Fetch Shopify orders |
| `process-shopify-orders-to-bc` | Every 30 minutes | Push orders to BC |
| `security-scan-scheduler` | Daily at 2:00 AM | Run security scans |

Authentication via `X-Scheduler-Secret` header.

## Error Handling Strategy

### Frontend
```typescript
try {
  const result = await apiCall();
  return result;
} catch (error) {
  // User-friendly message
  toast.error('Failed to process request');
  
  // Log for debugging
  console.error('API call failed:', error);
  
  // Track in monitoring (future)
  // trackError(error);
}
```

### Backend
```typescript
try {
  const result = await externalAPI();
  return new Response(JSON.stringify(result), { status: 200 });
} catch (error) {
  // Detailed server-side logging
  console.error('External API failed:', {
    error: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString()
  });
  
  // Generic client response
  return new Response(
    JSON.stringify({ error: 'Processing failed' }),
    { status: 500 }
  );
}
```

## Performance Considerations

1. **Database Queries**
   - Use indexes on frequently queried columns
   - Limit result sets with pagination
   - Avoid N+1 queries with JOINs or eager loading

2. **Frontend**
   - Code splitting with React.lazy()
   - TanStack Query for caching
   - Debounce user inputs
   - Virtual scrolling for large lists

3. **Edge Functions**
   - Keep functions small and focused
   - Cache external API responses
   - Use connection pooling for database

## Scalability

Current architecture supports:
- **Users**: 1000+ concurrent users
- **Orders**: 10,000+ orders/day
- **Products**: 50,000+ SKUs
- **API Calls**: 100,000+ requests/day

For higher scale:
1. Enable database read replicas
2. Add CDN for static assets
3. Implement Redis caching
4. Consider queue-based processing

## Monitoring and Observability

### Current Implementation
- Database logs via `bc_sync_logs`, `bc_api_call_logs`
- Integration health via `integration_diagnostics`
- Manual monitoring through dashboard

### Future Enhancements
- Application Performance Monitoring (APM)
- Error tracking (Sentry)
- Log aggregation (Datadog, LogRocket)
- Uptime monitoring
- Alert notifications

## Disaster Recovery

### Backup Strategy
- **Database**: Supabase automatic daily backups (30-day retention)
- **Files**: Supabase Storage with geo-redundancy
- **Code**: Git version control

### Recovery Procedures
1. Database restore from Supabase dashboard
2. Roll back to previous Git commit
3. Re-deploy edge functions
4. Verify integrations

### High Availability
- Supabase provides 99.9% uptime SLA
- Multi-region failover (Pro plan)
- Auto-scaling for traffic spikes

---

For implementation details, see:
- [Database Schema](./DATABASE.md)
- [API Documentation](./API.md)
- [Security Guide](./SECURITY.md)
