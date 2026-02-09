# Contributing to Integration System

Thank you for your interest in contributing! This document provides guidelines and instructions for contributing to the project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Testing Guidelines](#testing-guidelines)
- [Submitting Changes](#submitting-changes)
- [Security](#security)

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

### Prerequisites

1. **Development Environment**
   ```bash
   node --version  # Should be >= 18.x
   npm --version   # Should be >= 9.x
   git --version
   ```

2. **Fork and Clone**
   ```bash
   # Fork the repository on GitHub
   # Then clone your fork
   git clone https://github.com/YOUR_USERNAME/PROJECT_NAME.git
   cd PROJECT_NAME
   
   # Add upstream remote
   git remote add upstream https://github.com/ORIGINAL_OWNER/PROJECT_NAME.git
   ```

3. **Install Dependencies**
   ```bash
   npm install
   ```

4. **Start Development Server**
   ```bash
   npm run dev
   ```

### Understanding the Codebase

Read these documents first:
- `README.md` - Project overview and setup
- `IMPLEMENTATION_SUMMARY.md` - Current implementation status
- `INTEGRATION_DIAGNOSTIC_REPORT.md` - System diagnostics

Key architectural concepts:
- **Supabase Backend**: All data flows through Supabase (PostgreSQL + Edge Functions)
- **Row-Level Security (RLS)**: Every table has security policies
- **Multi-Store Architecture**: Shopify integration supports multiple stores
- **Scheduled Sync**: Automated jobs run on cron schedules
- **AI Integration**: Lovable AI for order transformation and processing

## Development Workflow

### Branch Naming

Use descriptive branch names:
```bash
feature/add-payment-export
fix/shopify-authentication
docs/update-contributing-guide
refactor/reconciliation-dashboard
security/sanitize-error-messages
```

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting)
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `test`: Adding tests
- `chore`: Maintenance tasks

**Examples:**
```bash
feat(shopify): add multi-store authentication
fix(bc-sync): handle null inventory quantities
docs(readme): add troubleshooting section
refactor(eudr): split lot creation into separate components
security(edge-functions): sanitize error messages
```

### Keep Your Fork Updated

```bash
# Fetch upstream changes
git fetch upstream

# Merge into your local main
git checkout main
git merge upstream/main

# Push to your fork
git push origin main
```

## Coding Standards

### TypeScript Guidelines

1. **Type Safety**
   ```typescript
   // ✅ Good: Explicit types
   interface UserProfile {
     id: string;
     full_name: string;
     department: string;
   }
   
   const fetchProfile = async (userId: string): Promise<UserProfile> => {
     // Implementation
   };
   
   // ❌ Bad: Using 'any'
   const fetchProfile = async (userId: any): Promise<any> => {
     // Don't do this
   };
   ```

2. **Null Handling**
   ```typescript
   // ✅ Good: Handle null explicitly
   const userName = profile?.full_name ?? 'Unknown User';
   
   // ❌ Bad: Assuming value exists
   const userName = profile.full_name;
   ```

3. **Error Handling**
   ```typescript
   // ✅ Good: Specific error types
   try {
     await syncOrders();
   } catch (error) {
     if (error instanceof AuthenticationError) {
       console.error('Auth failed:', error.message);
     } else {
       console.error('Sync failed:', error);
     }
   }
   ```

### React Best Practices

1. **Component Structure**
   ```tsx
   // ✅ Good: Functional component with proper typing
   interface ButtonProps {
     onClick: () => void;
     children: React.ReactNode;
     variant?: 'primary' | 'secondary';
   }
   
   export const Button: React.FC<ButtonProps> = ({ 
     onClick, 
     children, 
     variant = 'primary' 
   }) => {
     return (
       <button onClick={onClick} className={`btn-${variant}`}>
         {children}
       </button>
     );
   };
   ```

2. **Hooks Usage**
   ```tsx
   // ✅ Good: Custom hooks for reusable logic
   const useShopifyOrders = (storeId: string) => {
     const [orders, setOrders] = useState<Order[]>([]);
     const [loading, setLoading] = useState(true);
     
     useEffect(() => {
       fetchOrders(storeId).then(setOrders).finally(() => setLoading(false));
     }, [storeId]);
     
     return { orders, loading };
   };
   ```

3. **State Management**
   ```tsx
   // ✅ Good: Zustand for global state
   import { create } from 'zustand';
   
   interface CartState {
     items: CartItem[];
     addItem: (item: CartItem) => void;
   }
   
   export const useCartStore = create<CartState>((set) => ({
     items: [],
     addItem: (item) => set((state) => ({ 
       items: [...state.items, item] 
     })),
   }));
   ```

### Design System

**Always use semantic tokens from `index.css`:**

```tsx
// ✅ Good: Semantic tokens
<Card className="bg-background border-border text-foreground">

// ❌ Bad: Direct colors
<Card className="bg-white border-gray-200 text-black">
```

**Available tokens:**
- Colors: `--background`, `--foreground`, `--primary`, `--secondary`, `--muted`, `--accent`
- Spacing: Use Tailwind spacing scale
- Typography: `--font-sans` for body text

### Supabase Development

1. **Database Migrations**
   ```sql
   -- Always include RLS policies
   CREATE TABLE new_feature (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     created_at TIMESTAMPTZ DEFAULT now(),
     user_id UUID NOT NULL,
     data JSONB
   );
   
   ALTER TABLE new_feature ENABLE ROW LEVEL SECURITY;
   
   -- User can only access their own records
   CREATE POLICY "Users can view own records"
     ON new_feature FOR SELECT
     USING (auth.uid() = user_id);
   
   CREATE POLICY "Users can insert own records"
     ON new_feature FOR INSERT
     WITH CHECK (auth.uid() = user_id);
   ```

2. **Edge Functions**
   ```typescript
   // Always include authentication check
   import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
   
   Deno.serve(async (req) => {
     // Verify authentication
     const authHeader = req.headers.get('Authorization');
     if (!authHeader) {
       return new Response(
         JSON.stringify({ error: 'Unauthorized' }),
         { status: 401 }
       );
     }
     
     // Sanitize errors - never leak implementation details
     try {
       const result = await processData();
       return new Response(JSON.stringify(result), { status: 200 });
     } catch (error) {
       console.error('Processing failed:', error);
       return new Response(
         JSON.stringify({ error: 'Processing failed' }),
         { status: 500 }
       );
     }
   });
   ```

3. **SECURITY DEFINER Functions**
   ```sql
   -- Use for controlled access bypassing RLS
   CREATE OR REPLACE FUNCTION insert_sync_log(
     p_entity_type TEXT,
     p_sync_type TEXT,
     p_status TEXT
   ) RETURNS UUID
   SECURITY DEFINER
   SET search_path = public
   LANGUAGE plpgsql
   AS $$
   DECLARE
     v_log_id UUID;
   BEGIN
     -- Validate caller
     IF auth.uid() IS NULL THEN
       RAISE EXCEPTION 'Unauthorized';
     END IF;
     
     -- Validate inputs
     IF p_entity_type IS NULL OR p_sync_type IS NULL THEN
       RAISE EXCEPTION 'Missing required parameters';
     END IF;
     
     -- Controlled write
     INSERT INTO bc_sync_logs (entity_type, sync_type, status)
     VALUES (p_entity_type, p_sync_type, p_status)
     RETURNING id INTO v_log_id;
     
     RETURN v_log_id;
   END;
   $$;
   ```

## Testing Guidelines

### Manual Testing Checklist

Before submitting PR, verify:

- [ ] **Authentication works**: Sign up, sign in, sign out
- [ ] **RLS enforced**: Users can only see their own data
- [ ] **No console errors**: Check browser console
- [ ] **Mobile responsive**: Test on mobile viewport
- [ ] **Dark mode**: UI works in both themes
- [ ] **Error handling**: Invalid inputs show proper errors
- [ ] **Loading states**: Proper loading indicators

### Integration Testing

Test external integrations:

```bash
# Test Shopify connection
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/sync-shopify-orders \
  -H "X-Scheduler-Secret: YOUR_SECRET"

# Test BC connection
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/bc-sync-data \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"entity_type": "products"}'
```

### Database Testing

```sql
-- Verify RLS policies work
SET ROLE authenticated;
SET request.jwt.claims.sub TO 'test-user-id';

-- This should only return records for test-user-id
SELECT * FROM profiles WHERE id = 'test-user-id';

-- This should fail or return empty
SELECT * FROM profiles WHERE id = 'other-user-id';
```

## Submitting Changes

### Pull Request Process

1. **Create PR from your fork**
   - Go to GitHub repository
   - Click "New Pull Request"
   - Select your feature branch

2. **Fill out PR template**
   ```markdown
   ## Description
   Brief description of what this PR does
   
   ## Type of Change
   - [ ] Bug fix
   - [ ] New feature
   - [ ] Breaking change
   - [ ] Documentation update
   
   ## Testing
   How did you test this?
   
   ## Screenshots
   (if applicable)
   
   ## Checklist
   - [ ] Code follows style guidelines
   - [ ] Tested locally
   - [ ] Documentation updated
   - [ ] No breaking changes (or documented)
   ```

3. **Address Review Comments**
   - Make requested changes
   - Push to same branch
   - PR automatically updates

4. **Merge**
   - Once approved, PR will be merged
   - Delete your feature branch

### What Gets Reviewed

- **Code quality**: Readable, maintainable, follows standards
- **Security**: No vulnerabilities, proper RLS, sanitized errors
- **Performance**: Efficient queries, minimal re-renders
- **Testing**: Adequate test coverage
- **Documentation**: Updated README, inline comments for complex logic

## Security

### Reporting Vulnerabilities

**DO NOT** open public issues for security vulnerabilities.

Instead:
1. Email: e.justus@riensch.de
2. Subject: "Security Vulnerability Report"
3. Include:
   - Description of vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if any)

### Security Best Practices

1. **Never commit secrets**
   ```bash
   # Add to .gitignore
   .env
   .env.local
   *.key
   *.pem
   ```

2. **Use environment variables**
   ```typescript
   // ✅ Good
   const apiKey = import.meta.env.VITE_API_KEY;
   
   // ❌ Bad
   const apiKey = 'hardcoded-api-key-12345';
   ```

3. **Sanitize user inputs**
   ```typescript
   import { z } from 'zod';
   
   const orderSchema = z.object({
     order_number: z.string().min(1).max(50),
     total_price: z.number().positive(),
   });
   
   const validatedOrder = orderSchema.parse(rawInput);
   ```

4. **Enable RLS on all tables**
   ```sql
   ALTER TABLE your_table ENABLE ROW LEVEL SECURITY;
   ```

## Questions?

- **Documentation**: Check README.md and docs/
- **Issues**: Search existing GitHub issues
- **Discussion**: Open a GitHub Discussion
- **Email**: e.justus@riensch.de (for urgent matters)

---

Thank you for contributing! 🎉
