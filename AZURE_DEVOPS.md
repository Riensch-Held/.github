# Azure DevOps Integration

This project uses Azure DevOps for work item tracking and CI/CD pipeline management.

## Work Item Tracking

### Related Work Item
**[IT RuH #11 - Integration System Deployment](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)**

Link PRs and commits to this work item to track progress:

```bash
# When creating a commit
git commit -m "feat(tools): deploy orchestration functions #11"

# When creating a PR
# Title: "Deploy three orchestration tools (closes #11)"
# Description will auto-link when merged
```

## Linking Branches and PRs

### Create Feature Branch
```bash
# Create branch with work item reference
git checkout -b feature/ruh-11-deploy-tools

# Push to origin
git push -u origin feature/ruh-11-deploy-tools

# In Azure Repos, branch will automatically link to work item
```

### Create Pull Request
1. Go to [Azure Repos](https://dev.azure.com/RH-GMBH-CO-KG/riensch-und-held)
2. Click "Pull requests" → "New pull request"
3. Select your feature branch
4. Fill out template:
   ```
   ## Description
   Deploy three orchestration tools:
   - multistore-sync-manager
   - inventory-sync-orchestrator
   - rag-report-generator

   Closes #11

   ## Type of Change
   - [x] New feature
   - [ ] Bug fix
   - [ ] Breaking change
   - [ ] Documentation update

   ## Testing
   - Verified Edge Functions deploy successfully
   - Tested with curl requests
   - Confirmed migrations apply cleanly
   ```
5. Link to work item: Click "Link to work item" → Select #11

### View Work Item Progress

1. Go to [IT RuH Project](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH)
2. Click "Work Items" → Find #11
3. See:
   - Related PRs and commits
   - Branch history
   - Deployment status
   - Comments and updates

## CI/CD Pipeline

### Pipeline Configuration
- **File**: `azure-pipelines.yml`
- **Trigger**: Automatic on PR, merge to main/develop
- **Status**: View in Pipelines → All pipelines

### Pipeline Stages

1. **Setup** (All branches)
   - Install Node.js 22.15.0
   - Install npm dependencies

2. **Quality** (All branches)
   - TypeScript type checking
   - ESLint validation
   - Required for PR approval

3. **Build** (All branches)
   - Vite frontend build
   - Edge Functions validation
   - Migration validation

4. **Staging** (develop branch only)
   - Deploy frontend to Lovable staging
   - Deploy Supabase to staging
   - Run smoke tests

5. **Production** (main branch only)
   - Deploy frontend to production
   - Deploy Supabase to production
   - Send deployment notification

### View Pipeline Results
```bash
# Clone and navigate to repo
git clone https://dev.azure.com/RH-GMBH-CO-KG/riensch-und-held

# In Azure DevOps:
# Pipelines → Runs → Select latest run
# Or view in PR: "Checks" tab shows all jobs
```

## Team Notification

Once deployment is complete:

1. **Update Work Item**
   - Navigate to [#11](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)
   - Change Status to "Done"
   - Add comment: "Deployed to production - multistore-sync-manager, inventory-sync-orchestrator, rag-report-generator"

2. **Create Discussion** (optional)
   - Go to [Project → Discussions](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_discussions)
   - Post deployment summary
   - Tag relevant team members

3. **Send Email Notification**
   - Use Azure DevOps email integration
   - Or manually email team: e.justus@riensch.de

## Commit Message Format

Link commits to #11:

```bash
# Feature commit
git commit -m "feat(multistore): add health check endpoint (closes #11)"

# Bug fix
git commit -m "fix(inventory): handle null quantities - #11"

# Documentation
git commit -m "docs(deployment): update deployment guide for #11"
```

Valid prefixes:
- `closes #11` - closes work item when PR merged
- `fixes #11` - alias for closes
- `resolves #11` - alias for closes
- `#11` - references without closing

## Azure Repos Permissions

For this project, ensure your Azure DevOps account has:
- [x] Contribute (create/edit files)
- [x] Create branch
- [x] Create pull request
- [x] Approve pull requests
- [ ] Merge pull requests (maintainers only)
- [ ] Delete branch (maintainers only)

Request access from: e.justus@riensch.de

## Project Links

- **Project**: [IT RuH](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH)
- **Repository**: [riensch-und-held](https://dev.azure.com/RH-GMBH-CO-KG/riensch-und-held)
- **Work Item #11**: [Integration System Deployment](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_workitems/edit/11/)
- **Pipelines**: [All Runs](https://dev.azure.com/RH-GMBH-CO-KG/riensch-und-held/_build)
- **Boards**: [Kanban View](https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_boards/board/t/IT%20RuH%20Team/Backlog)

---

For questions or issues with Azure DevOps integration, contact: e.justus@riensch.de
