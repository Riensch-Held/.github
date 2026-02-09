# 🚀 Quick Start: Deploy to Production

**Work Item**: [IT RuH #11](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)

## 5-Minute Deployment

### Step 1: Prepare Code (2 min)
```bash
cd /workspaces/riensch-und-held

# Verify environment
node --version   # Should be >= 18.x
npm --version    # Should be >= 9.x

# Verify builds
npm run build    # Should complete without errors
npm run type-check  # Should have 0 type errors
```

### Step 2: Create Deployment Branch (1 min)
```bash
# Create feature branch linked to work item
git checkout -b feature/ruh-11-deploy-tools

# Stage all changes
git add .

# Commit with conventional commit message
git commit -m "feat(integration): deploy orchestration tools (closes #11)"

# Push to origin
git push -u origin feature/ruh-11-deploy-tools
```

### Step 3: Create PR & Link Work Item (1 min)

Go to Azure Repos:
1. Navigate to [Pull Requests](https://dev.azure.com/RH-GMBH-CO-KG/riensch-und-held/_git/riensch-und-held/pullrequests)
2. Click "New pull request"
3. Select `feature/ruh-11-deploy-tools` → `main`
4. Fill PR title: `Deploy three orchestration tools (closes #11)`
5. Add comment with this description:
   ```
   ## Three New Tools Deployed
   - multistore-sync-manager: Multi-store Shopify operations
   - inventory-sync-orchestrator: Cross-system inventory reconciliation
   - rag-report-generator: AI-powered document analysis and reporting

   Closes #11
   ```
6. Click "Link to work item" and select #11

### Step 4: Verify Pipeline (1 min)

Azure DevOps will automatically:
- ✅ Run TypeScript checks
- ✅ Build frontend
- ✅ Validate Edge Functions
- ✅ Verify migrations

Wait for all checks to pass (green checkmarks).

### Step 5: Approve & Merge

1. Request approval from team lead
2. Once approved, click "Complete pull request"
3. Select "Squash commit" and merge to `main`

## 🎯 Production Deployment (When Ready)

Once PR is merged to `main`, production deployment triggers automatically:

```bash
# The azure-pipelines.yml automatically:
# 1. Deploys database migrations to production
# 2. Deploys all Edge Functions to production
# 3. Runs smoke tests
# 4. Notifies team
```

### Manual Deployment (If Needed)
```bash
# Get production Supabase credentials from team lead
export SUPABASE_URL="https://production.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="your-key-here"

# Link to production project
supabase link --project-ref production-id

# Deploy database
supabase db push

# Deploy Edge Functions
supabase functions deploy

# Verify
supabase functions list
```

## ✅ Post-Deployment

1. **Verify Deployment**
   ```bash
   # Test multistore manager
   curl -X POST https://production.supabase.co/functions/v1/multistore-sync-manager \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -d '{"action": "list_stores"}'
   ```

2. **Update Work Item**
   - Go to [#11](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)
   - Change Status: "In Progress" → "Done"
   - Add comment: "✅ Deployed to production"

3. **Announce to Team**
   - Email: e.justus@riensch.de
   - Subject: "Integration Tools Deployed - #11"
   - Include: New tool URLs, monitoring links, support info

## 📚 Full Documentation

For detailed information, see:
- `DEPLOYMENT.md` - Complete step-by-step guide
- `AZURE_DEVOPS.md` - Work item and CI/CD details
- `CONTRIBUTING.md` - Code standards and PR process
- `PROJECT_STATUS.md` - Full implementation summary

## 🆘 Troubleshooting

**Pipeline failing?**
- Check: [Pipeline Runs](https://dev.azure.com/RH-GMBH-CO-KG/riensch-und-held/_build)
- Click failed job to see error logs
- Fix and force-push: `git push origin feature/ruh-11-deploy-tools --force-with-lease`

**Deployment stuck?**
- Check credentials: `supabase projects list`
- Verify network: `curl -I https://supabase.com`
- Contact: e.justus@riensch.de

**Need to rollback?**
See `DEPLOYMENT.md` → "Rollback Procedures" section

---

**That's it!** The system will handle the rest automatically. 🎉

Questions? → e.justus@riensch.de
