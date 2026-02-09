# Contributing to Riensch & Held Integration System

We welcome contributions! This document outlines how to get started, code standards, testing guidelines, and the PR process.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Code Standards](#code-standards)
- [Testing](#testing)
- [Submitting a Pull Request](#submitting-a-pull-request)
- [Security](#security)
- [Resources](#resources)

## Code of Conduct

### Our Standards

- **Be respectful**: Treat everyone with respect and consideration
- **Be collaborative**: Work together and help each other
- **Be professional**: Keep discussions focused and constructive
- **Be inclusive**: Welcome developers of all backgrounds and skill levels

### Unacceptable Behavior

- Harassment, discrimination, or intimidation
- Trolling, insulting comments, or personal attacks
- Publishing private information without permission
- Any conduct inappropriate in a professional setting

## Getting Started

### Development Environment Setup

1. **Verify Prerequisites**
   ```bash
   node --version  # Should be >= 18.x
   npm --version   # Should be >= 9.x
   git --version
   ```

2. **Fork and Clone**
   ```bash
   # Fork the repository on GitHub
   # Then clone your fork
   git clone https://github.com/YOUR_USERNAME/riensch-und-held.git
   cd riensch-und-held

   # Add upstream remote for syncing
   git remote add upstream https://github.com/erkdmonkey/riensch-und-held.git
   ```

3. **Install Dependencies**
   ```bash
   npm install
   ```

4. **Set Up Environment**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your credentials
   # (For Lovable Cloud, Supabase is auto-configured)
   ```

5. **Start Development Server**
   ```bash
   npm run dev
   ```

### Understanding the Codebase

Start by reading:
- [`README.md`](./README.md) - Project overview
- [`IMPLEMENTATION_SUMMARY.md`](./IMPLEMENTATION_SUMMARY.md) - Current features
- [`INTEGRATION_DIAGNOSTIC_REPORT.md`](./INTEGRATION_DIAGNOSTIC_REPORT.md) - System health
- [`TOOLS_IMPLEMENTATION_GUIDE.md`](./TOOLS_IMPLEMENTATION_GUIDE.md) - Three new orchestration tools

Key concepts:
- **Supabase**: PostgreSQL backend + Edge Functions (Deno)
- **Row-Level Security (RLS)**: Every table has security policies
- **Multi-Store Architecture**: Shopify supports multiple store synchronization
- **Automated Sync**: Cron jobs for BC, Shopify, security scans
- **AI Integration**: Lovable AI for intelligent order transformation

## Development Workflow

### Branch Naming Convention

Use descriptive, lowercase branch names:

```bash
feature/add-inventory-reconciliation
fix/shopify-authentication-error
docs/update-security-guide
refactor/simplify-bc-sync
security/sanitize-error-messages
perf/optimize-vector-search
```

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body explaining why]

[optional footer with breaking changes]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation
- `style`: Code formatting (no logic change)
- `refactor`: Restructure code
- `perf`: Performance improvement
- `test`: Add tests
- `chore`: Maintenance

**Examples:**
```bash
feat(shopify): add multi-store health check endpoint
fix(bc-sync): handle null inventory quantities gracefully
docs(readme): add troubleshooting for RLS errors
refactor(eudr): split lot creation into separate functions
security(edge-functions): sanitize all error responses
perf(rag): optimize vector search with batching
```

### Keep Your Fork Synced

```bash
# Fetch latest from upstream
git fetch upstream

# Rebase your branch
git rebase upstream/main

# Force push (only on your feature branch!)
git push origin feature/your-feature --force-with-lease
```

## Code Standards

### TypeScript Guidelines

**Type Safety** - Always provide explicit types:

```typescript
// ✅ Good: Explicit types
interface OrderSyncResult {
  success: boolean;
  order_id: string;
  bc_order_number?: string;
  error?: string;
}

const syncOrder = async (orderId: string): Promise<OrderSyncResult> => {
  // Implementation
};

// ❌ Avoid: Using 'any'
const syncOrder = async (orderId: any): Promise<any> => {
  // Don't do this
};
```

**Null/Undefined Handling**:

```typescript
// ✅ Good: Explicit null coalescing
const storeName = store?.name ?? 'Unknown Store';
const quantity = inventory?.quantity ?? 0;

// ❌ Bad: Assuming values exist
const storeName = store.name;
const quantity = inventory.quantity;
```

**Error Handling**:

```typescript
// ✅ Good: Specific error types
try {
  await syncShopifyOrders();
} catch (error) {
  if (error instanceof AuthenticationError) {
    console.error('Authentication failed:', error.message);
    throw new Error('Please verify Shopify credentials');
  } else if (error instanceof RateLimitError) {
    console.error('Rate limited, retrying...', error.message);
  } else {
    console.error('Unexpected error:', error);
    throw error;
  }
}
```

### React Best Practices

**Component Structure**:

```tsx
// ✅ Good: Typed functional component
interface OrderListProps {
  storeId: string;
  onOrderSelect?: (orderId: string) => void;
}

export const OrderList: React.FC<OrderListProps> = ({
  storeId,
  onOrderSelect
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  return (
    <div className="space-y-2">
      {orders.map(order => (
        <OrderCard
          key={order.id}
          order={order}
          onClick={() => onOrderSelect?.(order.id)}
        />
      ))}
    </div>
  );
};
```

**Custom Hooks**:

```tsx
// ✅ Good: Reusable hook with proper typing
interface UseOrdersResult {
  orders: Order[];
  loading: boolean;
  error?: Error;
  refetch: () => Promise<void>;
}

const useOrders = (storeId: string): UseOrdersResult => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error>();

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const data = await supabase
          .from('shopify_orders')
          .select('*')
          .eq('store_id', storeId);
        setOrders(data || []);
      } catch (err) {
        setError(err as Error);
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [storeId]);

  return { orders, loading, error, refetch: fetchOrders };
};
```

**State Management** with Zustand:

```tsx
// ✅ Good: Typed store
interface SyncState {
  status: 'idle' | 'syncing' | 'complete' | 'error';
  lastSync?: Date;
  syncOrder: (storeId: string) => Promise<void>;
}

export const useSyncStore = create<SyncState>((set) => ({
  status: 'idle',
  syncOrder: async (storeId) => {
    set({ status: 'syncing' });
    try {
      await triggerSync(storeId);
      set({ status: 'complete', lastSync: new Date() });
    } catch {
      set({ status: 'error' });
    }
  },
}));
```

### Database Changes

**Always enable RLS and add policies**:

```sql
-- Create table with UUID and timestamps
CREATE TABLE inventory_sync_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES shopify_stores(id),
  product_id TEXT NOT NULL,
  article_number TEXT NOT NULL,
  bc_quantity INTEGER,
  shopify_quantity INTEGER,
  sync_enabled BOOLEAN DEFAULT true,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE inventory_sync_status ENABLE ROW LEVEL SECURITY;

-- Add security policy
CREATE POLICY "Users can view inventory for their stores"
  ON inventory_sync_status FOR SELECT
  USING (
    auth.uid() IN (
      SELECT user_id FROM store_users
      WHERE store_id = inventory_sync_status.store_id
    )
  );

-- Add indexes for performance
CREATE INDEX idx_inventory_sync_store_id
  ON inventory_sync_status(store_id);
CREATE INDEX idx_inventory_sync_article
  ON inventory_sync_status(article_number);
```

### Edge Functions Security

**Always validate and sanitize**:

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

serve(async (req: Request) => {
  // ✅ Always verify authentication
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401 }
    );
  }

  try {
    // Validate and parse input
    const { action, storeId } = await req.json();

    if (!action || !storeId) {
      return new Response(
        JSON.stringify({ error: 'Missing required parameters' }),
        { status: 400 }
      );
    }

    // Process request
    const result = await processSync(storeId, action);

    // Return success
    return new Response(
      JSON.stringify({ success: true, ...result }),
      { status: 200 }
    );

  } catch (error) {
    // ✅ Sanitize errors - never leak implementation details
    console.error('Processing error:', error);
    return new Response(
      JSON.stringify({ error: 'Processing failed' }),
      { status: 500 }
    );
  }
});
```

### Input Validation with Zod

```typescript
import { z } from 'zod';

// ✅ Good: Schema validation
const OrderSchema = z.object({
  order_number: z.string().min(1).max(50),
  customer_email: z.string().email(),
  total_price: z.number().positive(),
  line_items: z.array(
    z.object({
      product_id: z.string(),
      quantity: z.number().int().positive(),
      price: z.number().positive(),
    })
  ),
});

const validateOrder = (data: unknown) => {
  try {
    return OrderSchema.parse(data);
  } catch (error) {
    throw new Error(`Invalid order: ${error.message}`);
  }
};
```

## Testing

### Manual Testing Checklist

Before submitting a PR, verify:

- [ ] No TypeScript errors: `npm run type-check`
- [ ] Code builds: `npm run build`
- [ ] Feature works locally: `npm run dev`
- [ ] No console errors or warnings
- [ ] Mobile responsive (test at 375px viewport)
- [ ] Keyboard navigation works
- [ ] Error cases handled gracefully
- [ ] Loading states visible
- [ ] RLS policies working (test as different user)

### Integration Testing

```bash
# Test multi-store sync
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/multistore-sync-manager \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "list_stores"}'

# Test inventory sync
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/inventory-sync-orchestrator \
  -H "X-Scheduler-Secret: YOUR_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"action": "sync_all"}'

# Test RAG report generation
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/rag-report-generator \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "search_documents", "query": "inventory levels"}'
```

### Database Testing

```sql
-- Verify RLS policies
SET ROLE authenticated;
SET request.jwt.claims.sub = 'test-user-id';

-- Should return records for this user
SELECT * FROM shopify_orders WHERE store_id = 'user-store-id';

-- Should return nothing (RLS blocks it)
SELECT * FROM shopify_orders WHERE store_id = 'other-store-id';
```

## Submitting a Pull Request

### 1. Create Feature Branch
```bash
git checkout -b feature/your-feature-name
```

### 2. Make Your Changes
- Follow code standards above
- Include comments for complex logic
- Update documentation if needed
- Add types (TypeScript)

### 3. Commit with Conventional Commits
```bash
git commit -m "feat(shopify): add inventory reconciliation"
```

### 4. Push to Your Fork
```bash
git push origin feature/your-feature-name
```

### 5. Open Pull Request
- Use clear title: "Add inventory reconciliation for multi-store"
- Fill out PR template:
  ```markdown
  ## Description
  Brief explanation of what this PR does

  ## Changes
  - Specific change 1
  - Specific change 2

  ## Type of Change
  - [ ] Bug fix
  - [ ] New feature
  - [ ] Breaking change
  - [ ] Documentation update

  ## Testing
  How did you test this? Include steps.

  ## Screenshots
  (if applicable)

  ## Checklist
  - [ ] Code follows style guidelines
  - [ ] Tested locally (desktop + mobile)
  - [ ] Documentation updated
  - [ ] No console errors
  - [ ] RLS policies verified
  ```

### 6. Respond to Review Comments
- Make requested changes
- Push to same branch (PR updates automatically)
- Mark conversations as resolved

### 7. Merge
- Once approved, PR will be merged
- Delete feature branch

## What Gets Reviewed

- **Code Quality**: Readable, maintainable, DRY principles
- **Security**: No hardcoded secrets, proper RLS, sanitized errors
- **Performance**: Efficient queries, minimal re-renders
- **TypeScript**: Strict types, no `any`
- **Testing**: Adequate manual/automated testing
- **Documentation**: Updated README, comments for complex code
- **Standards**: Follows Conventional Commits and code style

## Security

### Reporting Vulnerabilities

**Do not open public GitHub issues for security vulnerabilities.**

Instead, email: **e.justus@riensch.de**

Include:
- Description of vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

### Security Checklist

- [ ] Never commit secrets (use `.env.local`)
- [ ] Environment variables for all credentials
- [ ] RLS enabled on all tables
- [ ] User inputs validated with Zod
- [ ] Error messages don't leak implementation details
- [ ] No hardcoded API keys or tokens
- [ ] SECURITY DEFINER functions include auth checks

## Resources

### Documentation
- [README.md](./README.md) - Project overview
- [TOOLS_IMPLEMENTATION_GUIDE.md](./TOOLS_IMPLEMENTATION_GUIDE.md) - Three tools guide
- [INTEGRATION_DIAGNOSTIC_REPORT.md](./INTEGRATION_DIAGNOSTIC_REPORT.md) - System health

### External
- [Supabase Documentation](https://supabase.com/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [React Documentation](https://react.dev)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [shadcn/ui](https://ui.shadcn.com)

### Tools
- [Conventional Commits](https://www.conventionalcommits.org/)
- [Zod Validation](https://zod.dev)
- [TanStack Query](https://tanstack.com/query)
- [Zustand](https://github.com/pmndrs/zustand)

## Questions?

- **Technical**: Check documentation or open GitHub Discussion
- **Security**: Email e.justus@riensch.de
- **Urgent**: Contact system administrator

---

**Thank you for contributing to Riensch & Held! 🙏**
