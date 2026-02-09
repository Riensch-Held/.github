# Integration System – Implementations & Solutions

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.x-61dafb.svg)](https://reactjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Cloud-3ecf8e.svg)](https://supabase.com/)

## Overview

Enterprise-grade integration platform connecting **Microsoft Dynamics 365 Business Central**, **Shopify**, and **EUDR compliance systems** for Riensch & Held GmbH & Co. KG. This system enables automated data synchronization, AI-powered order processing, and comprehensive business intelligence.

### Key Features

- 🔄 **Bi-directional Sync**: Real-time data synchronization between BC, Shopify, and internal systems
- 🤖 **AI-Powered Processing**: Intelligent order transformation and data enrichment using Lovable AI
- 📊 **Business Intelligence**: Advanced analytics and reconciliation dashboards
- 🌍 **EUDR Compliance**: Comprehensive tracking for EU Deforestation Regulation
- 🛡️ **Enterprise Security**: Row-level security, audit trails, and compliance monitoring
- 🏪 **Multi-Store Support**: Manages Finum Shop Europe and Finum North America Corp

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend Layer                        │
│  React + TypeScript + Tailwind CSS + shadcn/ui         │
└─────────────────┬───────────────────────────────────────┘
                  │
┌─────────────────▼───────────────────────────────────────┐
│                 Supabase Backend                         │
│  ┌──────────────┬──────────────┬─────────────────────┐ │
│  │ PostgreSQL   │ Edge Functions│ Storage + Auth     │ │
│  │ Database     │ (Deno)        │                    │ │
│  └──────────────┴──────────────┴─────────────────────┘ │
└─────────────────┬───────────────────────────────────────┘
                  │
    ┌─────────────┼─────────────┐
    ▼             ▼             ▼
┌─────────┐  ┌─────────┐  ┌──────────┐
│Business │  │Shopify  │  │SendCloud │
│Central  │  │Stores   │  │Shipping  │
│(BC)     │  │         │  │          │
└─────────┘  └─────────┘  └──────────┘
```

## Getting Started

### Prerequisites

- **Node.js** >= 18.x
- **npm** >= 9.x
- **Git**
- **Supabase CLI** (for backend development)

### Installation

```bash
# Clone the repository
git clone <YOUR_GIT_URL>
cd <YOUR_PROJECT_NAME>

# Install dependencies
npm install

# Start development server
npm run dev
```

The application will be available at `http://localhost:8080`

### Environment Setup

The project uses Lovable Cloud (Supabase) for backend services. Environment variables are automatically configured:

```env
VITE_SUPABASE_URL=<auto-configured>
VITE_SUPABASE_PUBLISHABLE_KEY=<auto-configured>
VITE_SUPABASE_PROJECT_ID=<auto-configured>
```

**Required Secrets** (configure in Lovable Cloud or your DevOps Variable Group):
- `BC_API_KEY` - Business Central API authentication
- `BC_CLIENT_SECRET` - OAuth client secret
- `SHOPIFY_ADMIN_TOKEN_EU` - Finum Shop Europe Admin API token
- `SHOPIFY_ADMIN_TOKEN_NA` - Finum North America Corp Admin API token
- `SHOPIFY_STOREFRONT_TOKEN_EU` - Storefront token for Finum Shop Europe (or set directly in DB)
- `SHOPIFY_STOREFRONT_TOKEN_NA` - Storefront token for Finum North America (or set directly in DB)
- (Legacy fallback) `SHOPIFY_ACCESS_TOKEN_EUROPE` / `SHOPIFY_ACCESS_TOKEN_NA` – recognized by diagnostics to ease migration
- `SCHEDULER_SECRET` - Cron job authentication
- `MCP_NOTION_API_KEY` / `MCP_LINEAR_API_KEY` - MCP server access for Lovable context
- `MCP_JIRA_BASE_URL`, `MCP_JIRA_EMAIL`, `MCP_JIRA_API_TOKEN` - Atlassian/Jira MCP configuration
- `SENDCLOUD_API_KEY`, `SENDCLOUD_API_SECRET` - Shared SendCloud credentials for parcel + invoice sync

**Frontend environment (Vite) for local storefront access):**
```
VITE_SHOPIFY_PERMANENT_DOMAIN=finum.myshopify.com
VITE_SHOPIFY_STOREFRONT_TOKEN=<corresponding storefront token>
```

## Building

```bash
# Production build
npm run build

# Preview production build
npm run preview

# Type checking
npm run type-check
```

Build output is generated in the `dist/` directory.

## Testing

### Manual Testing

1. **Integration Diagnostics**
   ```bash
   # Navigate to /bc/shopify in the app
   # Click "Diagnose" tab
   # View system health checks
   ```

See [Lovable MCP Integration](docs/lovable-mcp-integration.md) for MCP server setup and SendCloud invoice forwarding.
For Shopify/Business Central setup tasks and the missing production store details to fill in, see [Shopify–Business Central Configuration Guide](docs/shopify-bc-configuration-guide.md).

2. **API Testing**
   ```bash
   # Test BC connection
   curl -X POST https://your-project.supabase.co/functions/v1/bc-odata-proxy \
     -H "Authorization: Bearer YOUR_TOKEN"
   
   # Test Shopify sync
   curl -X POST https://your-project.supabase.co/functions/v1/sync-shopify-orders \
     -H "X-Scheduler-Secret: YOUR_SECRET"
   ```

3. **Database Testing**
   - Use Lovable Cloud UI to inspect tables
   - Verify RLS policies are enforced
   - Check sync logs for errors

### Automated Testing (Future)

```bash
# Unit tests (to be implemented)
npm run test

# E2E tests (to be implemented)
npm run test:e2e

# Coverage report (to be implemented)
npm run test:coverage
```

## Project Structure

```
.
├── src/
│   ├── components/          # React components
│   │   ├── admin/          # Admin dashboard modules
│   │   ├── bc/             # Business Central integration
│   │   ├── eudr/           # EUDR compliance tracking
│   │   └── ui/             # shadcn/ui components
│   ├── pages/              # Route pages
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Utilities and helpers
│   └── integrations/       # Supabase client (auto-generated)
├── supabase/
│   ├── functions/          # Edge Functions (Deno)
│   └── migrations/         # Database migrations
├── public/                 # Static assets
└── docs/                   # Additional documentation
```

## Key Integration Systems

### 1. Business Central Synchronization

**File**: `supabase/functions/bc-sync-scheduler/index.ts`

Runs every 10 minutes, syncing:
- Products (with HS/CN/TARIC codes)
- Product units
- Inventory levels
- Approved travel expenses

```typescript
// Example: Trigger manual sync
await supabase.functions.invoke('bc-sync-data', {
  body: { entity_type: 'products' }
});
```

### 2. Shopify Order Processing

**File**: `supabase/functions/sync-shopify-orders/index.ts`

Automated every 30 minutes:
1. Fetch orders from both Shopify stores
2. Store in `shopify_orders` table
3. AI agent converts to BC format
4. Push to Business Central

```typescript
// Order transformation with AI
const bcPayload = await generateBCOrderPayload(shopifyOrder);
```

### 3. EUDR Compliance Tracking

**Module**: `src/components/eudr/`

Tracks lots, DDS statements, DESADV messages for regulatory compliance.

### 4. Payment Reconciliation

**Component**: `src/components/automation/ReconciliationDashboard.tsx`

Monitors payment discrepancies across platforms.

## Contributing

We welcome contributions! Please follow these guidelines:

### Code Style

- **TypeScript**: Strict mode enabled
- **React**: Functional components with hooks
- **Formatting**: Prettier + ESLint
- **Naming**: camelCase for variables, PascalCase for components

### Development Workflow

1. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Follow existing code patterns
   - Update documentation
   - Test thoroughly

3. **Commit with conventional commits**
   ```bash
   git commit -m "feat: add payment reconciliation export"
   git commit -m "fix: shopify multi-store authentication"
   ```

4. **Push and create pull request**
   ```bash
   git push origin feature/your-feature-name
   ```

### Pull Request Guidelines

- **Clear title**: Describe what the PR does
- **Description**: Explain why and how
- **Screenshots**: For UI changes
- **Testing**: Describe how you tested
- **Breaking changes**: Highlight any breaking changes

### Adding New Features

1. **Database Changes**: Use Supabase migrations
   ```sql
   -- Example migration
   CREATE TABLE new_feature (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     created_at TIMESTAMPTZ DEFAULT now()
   );
   
   ALTER TABLE new_feature ENABLE ROW LEVEL SECURITY;
   ```

2. **Edge Functions**: Follow security patterns
   ```typescript
   // Always sanitize errors
   return new Response(
     JSON.stringify({ error: 'Processing failed' }),
     { status: 500 }
   );
   ```

3. **UI Components**: Use design system
   ```tsx
   // Use semantic tokens, not direct colors
   <Card className="bg-background border-border">
   ```

### Security Guidelines

- **Never commit secrets** - Use environment variables
- **RLS policies** - All tables must have RLS enabled
- **Input validation** - Use Zod schemas
- **SECURITY DEFINER** - Follow established patterns
- **Error sanitization** - Don't leak implementation details

## Deployment

### Frontend Deployment

Lovable automatically deploys frontend changes:

1. Click **Publish** button in Lovable editor
2. Review changes
3. Click **Update** to deploy

### Backend Deployment

Edge functions deploy automatically on save. No manual action required.

### Environment Configuration

Configure secrets in Lovable Cloud:
- Navigate to Settings → Secrets
- Add required API keys and tokens
- Edge functions automatically receive them

## Monitoring

### Integration Health

Check `/bc/shopify` → **Diagnose** tab for:
- Missing configurations
- API connectivity
- Sync status
- Error logs

### Database Logs

View logs in Lovable Cloud:
- `bc_sync_logs` - BC sync history
- `bc_api_call_logs` - API call tracking
- `inventory_sync_logs` - Inventory changes
- `integration_diagnostics` - Health checks

### Scheduled Jobs

Monitor cron jobs:
- `bc-sync-scheduler` - Every 10 minutes
- `shopify-order-sync-scheduler` - Every 30 minutes
- `security-scan-scheduler` - Daily

## Troubleshooting

### Common Issues

**Shopify orders not syncing?**
- Verify store is active in `shopify_stores` table
- Check access tokens in secrets
- Review `shopify_orders` table for errors

**BC connection failing?**
- Test connection in `/admin/d365-connection`
- Verify `BC_API_KEY` and `BC_CLIENT_SECRET`
- Check `bc_connection_config` table

**RLS policy errors?**
- Ensure user is authenticated
- Verify policy allows operation
- Check `auth.uid()` matches record owner

## Resources

- **Lovable Documentation**: https://docs.lovable.dev
- **Supabase Docs**: https://supabase.com/docs
- **BC API Reference**: https://learn.microsoft.com/en-us/dynamics365/business-central/
- **Shopify API**: https://shopify.dev/docs/api

## License

MIT License - See [LICENSE](LICENSE) file for details

## Support

For issues and questions:
- **Project Issues**: Create a GitHub issue
- **Company Email**: e.justus@riensch.de
- **Emergency**: Contact system administrator

---

**Built with ❤️ for Riensch & Held GmbH & Co. KG**
