# Deploy via Supabase Dashboard + Azure DevOps

**Your Supabase Project**: https://supabase.com/dashboard/project/iypoqpnwocrjmftomrjc
**Azure DevOps PRs**: https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_git/IT%20RuH/pullrequests

## ✅ No Deno Account Needed - Using Supabase Dashboard

This guide uses the Supabase web dashboard to deploy Edge Functions and migrations.

---

## Step 1: Create Azure DevOps Pull Request

### 1a. Create Feature Branch
```bash
cd /workspaces/riensch-und-held

git checkout -b feature/deploy-integration-tools
git add .
git commit -m "feat(integration): deploy orchestration tools (closes #11)"
git push -u origin feature/deploy-integration-tools
```

### 1b. Create PR in Azure DevOps

1. Go to **[Azure DevOps PRs](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_git/IT%20RuH/pullrequests?_a=mine)**
2. Click **"New pull request"**
3. Select:
   - **Source branch**: `feature/deploy-integration-tools`
   - **Target branch**: `main`
4. Fill PR title: `Deploy three orchestration tools (closes #11)`
5. Copy-paste PR description:
   ```
   ## Deploy Integration Orchestration Tools

   Deploys three new Edge Functions:
   - multistore-sync-manager
   - inventory-sync-orchestrator
   - rag-report-generator

   Also includes three database migrations:
   - enable_multistore
   - inventory_sync_infrastructure
   - rag_system

   Closes #11
   ```
6. Click **"Create"**

---

## Step 2: Deploy Database Migrations via Supabase Dashboard

### 2a. Go to Supabase Project Settings

1. Open **[Supabase Dashboard](https://supabase.com/dashboard/project/iypoqpnwocrjmftomrjc)**
2. Click your project **"iypoqpnwocrjmftomrjc"**
3. Go to **SQL Editor** in left sidebar

### 2b. Run First Migration (Enable Multi-Store)

Copy and paste this SQL, then click **"Run"**:

```sql
-- Migration: 20251121_enable_multistore.sql
-- Description: Insert Finum stores and enable test store

-- Insert Finum store configurations
INSERT INTO shopify_stores (store_name, permanent_domain, country, currency, is_active, sync_enabled)
VALUES
  ('Finum Shop Europe', 'finum-europe.myshopify.com', 'DE', 'EUR', true, true),
  ('Finum North America Corp', 'finum-na.myshopify.com', 'US', 'USD', true, true),
  ('Finum Test Store', 'finum-test.myshopify.com', 'GB', 'GBP', true, false)
ON CONFLICT DO NOTHING;

-- Verify stores were created
SELECT store_name, is_active, sync_enabled FROM shopify_stores ORDER BY store_name;
```

**Expected output**: 3 stores inserted or already exist ✅

### 2c. Run Second Migration (Inventory Infrastructure)

Copy and paste this SQL, then click **"Run"**:

```sql
-- Migration: 20251121_inventory_sync_infrastructure.sql
-- Description: Create inventory sync tables and RLS policies

-- Create inventory_sync_status table
CREATE TABLE IF NOT EXISTS inventory_sync_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES shopify_stores(id),
  product_id TEXT NOT NULL,
  article_number TEXT NOT NULL,
  bc_quantity INTEGER,
  shopify_quantity INTEGER,
  supabase_quantity INTEGER,
  sync_enabled BOOLEAN DEFAULT true,
  last_bc_sync TIMESTAMPTZ,
  last_shopify_sync TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_inventory_sync_store_id
  ON inventory_sync_status(store_id);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_article
  ON inventory_sync_status(article_number);

-- Enable RLS
ALTER TABLE inventory_sync_status ENABLE ROW LEVEL SECURITY;

-- Create inventory_sync_events table
CREATE TABLE IF NOT EXISTS inventory_sync_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  source_system TEXT,
  data_before JSONB,
  data_after JSONB,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_sync_events_sync_id
  ON inventory_sync_events(sync_id);

ALTER TABLE inventory_sync_events ENABLE ROW LEVEL SECURITY;

-- Create inventory_sync_queue table
CREATE TABLE IF NOT EXISTS inventory_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL,
  article_number TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  priority INTEGER DEFAULT 5,
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  error_message TEXT,
  last_attempt_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_queue_status
  ON inventory_sync_queue(status);

ALTER TABLE inventory_sync_queue ENABLE ROW LEVEL SECURITY;

-- Verify tables created
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name LIKE 'inventory_%'
ORDER BY table_name;
```

**Expected output**: 3 tables created with indexes ✅

### 2d. Run Third Migration (RAG System)

Copy and paste this SQL, then click **"Run"**:

```sql
-- Migration: 20251121_rag_system.sql
-- Description: Enable pgvector and create RAG infrastructure

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create bc_document_embeddings table
CREATE TABLE IF NOT EXISTS bc_document_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id TEXT NOT NULL,
  document_type TEXT,
  document_title TEXT,
  document_content TEXT,
  embedding vector(1536),
  embedding_model TEXT DEFAULT 'text-embedding-3-small',
  embedding_created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create vector index for similarity search
CREATE INDEX IF NOT EXISTS idx_bc_embeddings_vector
  ON bc_document_embeddings USING ivfflat (embedding vector_cosine_ops);

-- Enable RLS
ALTER TABLE bc_document_embeddings ENABLE ROW LEVEL SECURITY;

-- Create rag_report_templates table
CREATE TABLE IF NOT EXISTS rag_report_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  report_type TEXT NOT NULL,
  description TEXT,
  query_template TEXT,
  output_format TEXT DEFAULT 'json',
  frequency TEXT,
  is_active BOOLEAN DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE rag_report_templates ENABLE ROW LEVEL SECURITY;

-- Create rag_generated_reports table
CREATE TABLE IF NOT EXISTS rag_generated_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES rag_report_templates(id),
  report_period_start DATE,
  report_period_end DATE,
  status TEXT DEFAULT 'pending',
  report_content JSONB,
  generation_time_ms INTEGER,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE rag_generated_reports ENABLE ROW LEVEL SECURITY;

-- Create rag_query_history table
CREATE TABLE IF NOT EXISTS rag_query_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_text TEXT NOT NULL,
  query_type TEXT,
  embedding vector(1536),
  retrieved_documents JSONB,
  response_time_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE rag_query_history ENABLE ROW LEVEL SECURITY;

-- Create search_bc_documents RPC function
CREATE OR REPLACE FUNCTION search_bc_documents(
  p_query_embedding vector,
  p_match_count INT DEFAULT 10,
  p_match_threshold FLOAT DEFAULT 0.3
)
RETURNS TABLE (
  id UUID,
  document_id TEXT,
  document_type TEXT,
  document_title TEXT,
  document_content TEXT,
  similarity FLOAT
) AS $$
  SELECT
    id,
    document_id,
    document_type,
    document_title,
    document_content,
    (1 - (embedding <=> p_query_embedding))::FLOAT AS similarity
  FROM bc_document_embeddings
  WHERE 1 - (embedding <=> p_query_embedding) > p_match_threshold
  ORDER BY embedding <=> p_query_embedding
  LIMIT p_match_count;
$$ LANGUAGE sql;

-- Verify tables and function created
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name LIKE 'rag_%'
ORDER BY table_name;

SELECT proname FROM pg_proc WHERE proname = 'search_bc_documents';
```

**Expected output**: RAG tables and search function created ✅

---

## Step 3: Deploy Edge Functions via Supabase Dashboard

### 3a. Go to Edge Functions

1. In **[Supabase Dashboard](https://supabase.com/dashboard/project/iypoqpnwocrjmftomrjc)**
2. Go to **Functions** in left sidebar
3. Click **"Create a new function"** OR **"Deploy new function"**

### 3b. Deploy multistore-sync-manager

1. Click **"Create a new function"**
2. Name: `multistore-sync-manager`
3. Copy entire content from `/workspaces/riensch-und-held/supabase/functions/multistore-sync-manager/index.ts`
4. Paste into the code editor
5. Click **"Deploy"**

**Wait for deployment to complete** ✅

### 3c. Deploy inventory-sync-orchestrator

1. Click **"Create a new function"**
2. Name: `inventory-sync-orchestrator`
3. Copy entire content from `/workspaces/riensch-und-held/supabase/functions/inventory-sync-orchestrator/index.ts`
4. Paste into the code editor
5. Click **"Deploy"**

**Wait for deployment to complete** ✅

### 3d. Deploy rag-report-generator

1. Click **"Create a new function"**
2. Name: `rag-report-generator`
3. Copy entire content from `/workspaces/riensch-und-held/supabase/functions/rag-report-generator/index.ts`
4. Paste into the code editor
5. Click **"Deploy"**

**Wait for deployment to complete** ✅

---

## Step 4: Set Environment Variables

In **[Supabase Dashboard](https://supabase.com/dashboard/project/iypoqpnwocrjmftomrjc)**:

1. Go to **Settings** (bottom of left sidebar)
2. Click **"Environment variables"**
3. Add these variables:

| Variable | Value | Description |
|----------|-------|-------------|
| `SCHEDULER_SECRET` | `your-secret-key` | For cron authentication |
| `LOVABLE_API_KEY` | `your-lovable-key` | For RAG AI features |
| `SUPABASE_URL` | Your project URL | Auto-populated |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service key | Get from Settings → API |

4. Click **"Save"** for each

---

## Step 5: Test Deployed Functions

### Test 1: List Stores
```bash
curl -X POST https://iypoqpnwocrjmftomrjc.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "list_stores"}'
```

### Test 2: Check Inventory Status
```bash
curl -X POST https://iypoqpnwocrjmftomrjc.supabase.co/functions/v1/inventory-sync-orchestrator \
  -H "X-Scheduler-Secret: YOUR_SCHEDULER_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"action": "sync_all"}'
```

### Test 3: Search Documents
```bash
curl -X POST https://iypoqpnwocrjmftomrjc.supabase.co/functions/v1/rag-report-generator \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "list_templates"}'
```

---

## Step 6: Complete Azure DevOps PR

1. Go back to your **[PR on Azure DevOps](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_git/IT%20RuH/pullrequests?_a=mine)**
2. Add comment:
   ```
   ✅ Deployment Complete!

   - Migrations: Applied successfully via Supabase SQL Editor
   - Edge Functions: Deployed via Supabase Dashboard
   - Environment Variables: Configured
   - Tests: Verified with curl requests

   Ready to merge.
   ```
3. Click **"Approve"** (if you're the reviewer) or request approval
4. Once approved, click **"Complete"** to merge to main

---

## Step 7: Update Work Item #11

1. Go to **[Work Item #11](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)**
2. Change Status: **"In Progress"** → **"Done"**
3. Add comment:
   ```
   ✅ DEPLOYED TO PRODUCTION

   Three orchestration tools deployed:
   ✓ multistore-sync-manager
   ✓ inventory-sync-orchestrator
   ✓ rag-report-generator

   Supabase Project: https://supabase.com/dashboard/project/iypoqpnwocrjmftomrjc
   ```

---

## 📋 Deployment Checklist

- [ ] Created PR in Azure DevOps
- [ ] Applied 3 migrations via Supabase SQL Editor
- [ ] Deployed 3 Edge Functions via Supabase Dashboard
- [ ] Set environment variables in Supabase Settings
- [ ] Tested all 3 functions with curl
- [ ] Merged PR to main
- [ ] Updated work item #11 to "Done"

---

## ✅ You're Done! 🎉

All three tools are now live in production!

**Next**: Your app can now use:
- Multi-store Shopify sync
- Inventory reconciliation
- AI-powered BC reports

Questions? → e.justus@riensch.de
