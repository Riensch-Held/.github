# Deployment Guide

**Related Azure DevOps Work Item:** [IT RuH #11 - Integration System Deployment](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)

## Overview

This guide covers deploying the Riensch & Held Integration System to production. The system consists of:

1. **Frontend**: React + Vite (deploys via Lovable Cloud)
2. **Backend**: Supabase Edge Functions (Deno runtime)
3. **Database**: PostgreSQL with RLS policies and migrations
4. **Integrations**: Business Central, Shopify (multi-store), EUDR, Payment reconciliation

## Prerequisites

### Local Requirements
- Node.js >= 18.x
- npm >= 9.x
- Git
- Supabase CLI: `npm install -g supabase`
- Azure CLI (for DevOps integration)

### Credentials Required
- Supabase project URL and service role key
- Business Central API credentials
- Shopify access tokens (both stores)
- Lovable AI API key
- Scheduler secret

## Deployment Stages

### Stage 1: Code Preparation

#### 1.1 Create Feature Branch
```bash
git checkout -b feature/deploy-three-tools

# Or for Azure DevOps, link to work item:
git checkout -b feature/ruh-11-deploy-integration-tools
```

#### 1.2 Verify Build Quality
```bash
# Type checking
npm run type-check

# Build frontend
npm run build

# Check for warnings
npm run build 2>&1 | grep -i "warning\|error"
```

#### 1.3 Validate Edge Functions
```bash
# Check all three functions exist
ls -la supabase/functions/{multistore-sync-manager,inventory-sync-orchestrator,rag-report-generator}/index.ts

# Verify deno.json configuration
cat supabase/functions/deno.json | grep -q "deno.ns" && echo "✓ Deno config valid"
```

#### 1.4 Validate Migrations
```bash
# Check all migrations present
ls -la supabase/migrations/20251121_*.sql

# Verify RLS policies in migrations
grep -c "ENABLE ROW LEVEL SECURITY" supabase/migrations/20251121_*.sql
# Expected: 3 (one per migration file)

# Verify no syntax errors
grep -c "CREATE TABLE\|ALTER TABLE\|CREATE FUNCTION" supabase/migrations/20251121_*.sql
```

### Stage 2: Staging Deployment

#### 2.1 Set Environment Variables
```bash
# Export Supabase staging credentials
export SUPABASE_URL="https://staging-project.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="your-staging-service-role-key"

# Verify connection
supabase projects list --linked
```

#### 2.2 Deploy Database Migrations
```bash
# Link to staging Supabase project
supabase link --project-ref staging-project-id

# Preview migrations
supabase db push --dry-run

# Deploy migrations
supabase db push
```

**Expected Output:**
```
Applying migration 20251121_enable_multistore.sql
✓ Enabled multi-store configuration

Applying migration 20251121_inventory_sync_infrastructure.sql
✓ Created inventory_sync_status table
✓ Created inventory_sync_events table
✓ Created inventory_sync_queue table

Applying migration 20251121_rag_system.sql
✓ Enabled pgvector extension
✓ Created bc_document_embeddings table
✓ Created search_bc_documents function
```

#### 2.3 Deploy Edge Functions
```bash
# Deploy all functions
supabase functions deploy

# Deploy individual functions (if needed)
supabase functions deploy multistore-sync-manager
supabase functions deploy inventory-sync-orchestrator
supabase functions deploy rag-report-generator
```

**Verify Deployment:**
```bash
# List deployed functions
supabase functions list

# Test multi-store manager
curl -X POST https://staging-project.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "list_stores"}'

# Expected response:
# {"success": true, "stores": [...], "summary": {...}}
```

#### 2.4 Configure Staging Environment Variables
In Supabase project settings → Edge Functions → Environment Variables:

```
SCHEDULER_SECRET=your-staging-scheduler-secret
LOVABLE_API_KEY=your-staging-lovable-key
SUPABASE_URL=https://staging-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-staging-service-role-key
```

#### 2.5 Testing on Staging

**Test 1: Multi-Store Manager**
```bash
# List stores
curl -X POST https://staging-project.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"action": "list_stores"}'

# Get specific store
curl -X POST https://staging-project.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"action": "get_store", "storeId": "store-uuid"}'

# Health check
curl -X POST https://staging-project.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"action": "store_health_check", "storeId": "store-uuid"}'
```

**Test 2: Inventory Sync Orchestrator**
```bash
# Sync single product
curl -X POST https://staging-project.supabase.co/functions/v1/inventory-sync-orchestrator \
  -H "X-Scheduler-Secret: YOUR_SECRET" \
  -d '{"action": "sync_product", "articleNumber": "TEST-001"}'

# Sync all inventory
curl -X POST https://staging-project.supabase.co/functions/v1/inventory-sync-orchestrator \
  -H "X-Scheduler-Secret: YOUR_SECRET" \
  -d '{"action": "sync_all"}'

# Process queue
curl -X POST https://staging-project.supabase.co/functions/v1/inventory-sync-orchestrator \
  -H "X-Scheduler-Secret: YOUR_SECRET" \
  -d '{"action": "process_queue"}'
```

**Test 3: RAG Report Generator**
```bash
# Search documents
curl -X POST https://staging-project.supabase.co/functions/v1/rag-report-generator \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"action": "search_documents", "query": "inventory levels"}'

# List templates
curl -X POST https://staging-project.supabase.co/functions/v1/rag-report-generator \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"action": "list_templates"}'
```

### Stage 3: Production Deployment

#### 3.1 Create Release Branch
```bash
# Ensure main branch is up to date
git checkout main
git pull upstream main

# Create release branch
git checkout -b release/1.0.0-integration-tools
```

#### 3.2 Update Version and Changelog
```bash
# Update package.json version
npm version patch  # or minor/major as appropriate

# Add deployment notes to changelog
# (if CHANGELOG.md exists)
```

#### 3.3 Create Pull Request
```bash
git push origin release/1.0.0-integration-tools

# Create PR on GitHub/Azure Repos linking to work item
# Title: "Release: Deploy integration orchestration tools"
# Reference work item: "Closes #11"
```

#### 3.4 Deploy to Production

Once PR is approved and merged:

```bash
# Verify on main branch
git checkout main
git pull upstream main

# Set production environment variables
export SUPABASE_URL="https://production-project.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="your-production-service-role-key"

# Link to production Supabase
supabase link --project-ref production-project-id

# Verify migrations (dry-run)
supabase db push --dry-run

# Deploy migrations to production
supabase db push

# Deploy Edge Functions
supabase functions deploy
```

#### 3.5 Configure Production Environment Variables
In Production Supabase → Settings → Environment Variables:

```
SCHEDULER_SECRET=your-production-scheduler-secret
LOVABLE_API_KEY=your-production-lovable-key
SUPABASE_URL=https://production-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-production-service-role-key
```

#### 3.6 Production Verification

Run smoke tests:

```bash
# Health check
curl -X POST https://production-project.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer PRODUCTION_TOKEN" \
  -d '{"action": "list_stores"}'

# Verify database accessible
psql postgresql://user:password@production-project.supabase.co/postgres \
  -c "SELECT version();"

# Check Edge Functions logs
supabase functions download-logs multistore-sync-manager --project-ref production-project-id
```

#### 3.7 Announce Deployment
```bash
# Update work item status
# Link: https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/
# Status: Done
# Comment: "Deployed multistore-sync-manager, inventory-sync-orchestrator, rag-report-generator to production"
```

## CI/CD Pipeline Integration

### Azure DevOps Pipeline

The project includes `azure-pipelines.yml` which automatically:

1. **On PR to main/develop**: Runs quality checks
   - TypeScript type checking
   - ESLint validation
   - Build verification
   - Edge Functions validation
   - Migration validation

2. **On merge to develop**: Deploys to staging
   - Builds frontend
   - Deploys migrations to staging
   - Deploys Edge Functions to staging
   - Runs smoke tests

3. **On merge to main**: Deploys to production
   - Builds frontend
   - Deploys migrations to production
   - Deploys Edge Functions to production
   - Sends deployment notification

### Enable Azure Pipelines

1. In Azure DevOps project, go to **Pipelines** → **New pipeline**
2. Select **Azure Repos Git** → your repository
3. Choose **Existing Azure Pipelines YAML file**
4. Select `azure-pipelines.yml` from main branch
5. Click **Save and run**

## Rollback Procedures

### Frontend Rollback
```bash
# Revert to previous version in Lovable Cloud
# Go to Project → Deployments → Select previous version → Restore
```

### Database Rollback
```bash
# Create rollback migration
supabase migration new rollback_rag_system

# Or restore from backup
supabase db push --exclude-schema auth

# For point-in-time recovery
# Contact Supabase support (Enterprise plan)
```

### Edge Functions Rollback
```bash
# Deploy previous version from Git
git checkout previous-commit
supabase functions deploy

# Or manually revert in Supabase dashboard
# Functions → Select function → Previous version
```

## Monitoring & Observability

### View Edge Function Logs
```bash
supabase functions download-logs multistore-sync-manager --limit 100
supabase functions download-logs inventory-sync-orchestrator --limit 100
supabase functions download-logs rag-report-generator --limit 100
```

### Database Monitoring
```sql
-- Check sync tables
SELECT COUNT(*) FROM inventory_sync_status;
SELECT COUNT(*) FROM inventory_sync_events;
SELECT COUNT(*) FROM inventory_sync_queue;

-- Check for errors
SELECT * FROM inventory_sync_events
WHERE event_type = 'error'
ORDER BY created_at DESC
LIMIT 10;
```

### Health Dashboard
Navigate to **[Dashboard → Diagnose tab](https://your-app.com/bc/shopify)**

Shows:
- Multi-store status
- Sync health
- Inventory discrepancies
- Recent errors

## Support & Troubleshooting

### Common Issues

**"Unauthorized" errors on Edge Functions**
- Verify `SCHEDULER_SECRET` matches in config
- Check JWT token is valid for user endpoints
- Confirm RLS policies allow access

**"Rate limit exceeded" from external APIs**
- Check BC/Shopify token limits
- Implement exponential backoff retry
- Review concurrent request counts

**Database connection errors**
- Verify `SUPABASE_URL` is correct
- Check `SUPABASE_SERVICE_ROLE_KEY` is valid
- Ensure database isn't in maintenance mode

**RLS policy errors**
- Verify `auth.uid()` is properly set
- Check policy conditions match your data
- Test with `SET request.jwt.claims.sub`

### Escalation

For urgent production issues:
- **Email**: e.justus@riensch.de
- **Emergency hotline**: Contact system administrator
- **Azure DevOps**: Create high-priority bug in work items

## Post-Deployment Checklist

- [ ] All three Edge Functions deployed and responding
- [ ] Database migrations applied successfully
- [ ] Environment variables configured
- [ ] RLS policies verified working
- [ ] Smoke tests passing
- [ ] Monitoring/alerts configured
- [ ] Documentation updated
- [ ] Team notified
- [ ] Work item marked complete

## Related Documentation

- [README.md](./README.md) - Project overview
- [CONTRIBUTING.md](./CONTRIBUTING.md) - Developer guidelines
- [TOOLS_IMPLEMENTATION_GUIDE.md](./TOOLS_IMPLEMENTATION_GUIDE.md) - Tool specifics
- [INTEGRATION_DIAGNOSTIC_REPORT.md](./INTEGRATION_DIAGNOSTIC_REPORT.md) - System health

---

**Last Updated**: November 21, 2025
**Deployment Stage**: Ready for production
**Work Item**: [IT RuH #11](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)
