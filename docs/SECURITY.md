# Security Guide

## Security Architecture

This application implements multiple layers of security following industry best practices.

## Table of Contents

- [Authentication & Authorization](#authentication--authorization)
- [Row-Level Security (RLS)](#row-level-security-rls)
- [Edge Function Security](#edge-function-security)
- [Data Protection](#data-protection)
- [API Security](#api-security)
- [Security Checklist](#security-checklist)

## Authentication & Authorization

### User Authentication

Powered by Supabase Auth with JWT tokens.

**Supported Methods:**
- Email + Password
- Magic Links (future)
- OAuth providers (future)

**Configuration:**
```typescript
// Auto-confirm emails (internal users)
// Configured in Supabase dashboard
{
  "MAILER_AUTOCONFIRM": true
}
```

### Role-Based Access Control

Users have department-based permissions:

```typescript
// Example: Check user department
const { data: profile } = await supabase
  .from('profiles')
  .select('department')
  .eq('id', user.id)
  .single();

// Restrict based on department
if (profile.department !== 'admin') {
  throw new Error('Unauthorized');
}
```

## Row-Level Security (RLS)

**All tables MUST have RLS enabled.**

### Basic RLS Pattern

```sql
-- Enable RLS
ALTER TABLE table_name ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own records
CREATE POLICY "Users view own records"
  ON table_name FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can only insert their own records
CREATE POLICY "Users insert own records"
  ON table_name FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can only update their own records
CREATE POLICY "Users update own records"
  ON table_name FOR UPDATE
  USING (auth.uid() = user_id);

-- Policy: Users can only delete their own records
CREATE POLICY "Users delete own records"
  ON table_name FOR DELETE
  USING (auth.uid() = user_id);
```

### Public Read Pattern

For data that should be readable by all authenticated users:

```sql
CREATE POLICY "Authenticated users can view"
  ON table_name FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only owner can modify"
  ON table_name FOR ALL
  USING (auth.uid() = created_by);
```

### Admin-Only Pattern

```sql
CREATE POLICY "Admins only"
  ON table_name FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.department = 'admin'
    )
  );
```

### Service Role Pattern

For Edge Functions that need to bypass RLS:

```sql
-- Deny direct service role access
CREATE POLICY "Deny service role"
  ON table_name FOR ALL
  USING (auth.uid() IS NOT NULL);

-- Create SECURITY DEFINER function for controlled access
CREATE OR REPLACE FUNCTION insert_record(
  p_data JSONB
) RETURNS UUID
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_id UUID;
BEGIN
  -- Validate caller
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  
  -- Validate inputs
  IF p_data IS NULL THEN
    RAISE EXCEPTION 'Invalid data';
  END IF;
  
  -- Controlled insert
  INSERT INTO table_name (data, user_id)
  VALUES (p_data, auth.uid())
  RETURNING id INTO v_id;
  
  RETURN v_id;
END;
$$;
```

## Edge Function Security

### Authentication

**Two authentication methods:**

1. **JWT for user requests**
   ```typescript
   const authHeader = req.headers.get('Authorization');
   if (!authHeader) {
     return new Response('Unauthorized', { status: 401 });
   }
   
   const token = authHeader.replace('Bearer ', '');
   const supabase = createClient(url, anonKey, {
     global: { headers: { Authorization: `Bearer ${token}` } }
   });
   
   const { data: { user }, error } = await supabase.auth.getUser();
   if (error || !user) {
     return new Response('Unauthorized', { status: 401 });
   }
   ```

2. **Scheduler secret for cron jobs**
   ```typescript
   const schedulerSecret = req.headers.get('X-Scheduler-Secret');
   const expectedSecret = Deno.env.get('SCHEDULER_SECRET');
   
   if (schedulerSecret !== expectedSecret) {
     return new Response('Forbidden', { status: 403 });
   }
   ```

### Input Validation

**Always validate inputs using Zod:**

```typescript
import { z } from 'https://deno.land/x/zod/mod.ts';

const requestSchema = z.object({
  entity_type: z.enum(['products', 'orders', 'inventory']),
  force: z.boolean().optional(),
  params: z.object({
    limit: z.number().max(1000).optional()
  }).optional()
});

try {
  const body = await req.json();
  const validated = requestSchema.parse(body);
  // Use validated data
} catch (error) {
  return new Response(
    JSON.stringify({ error: 'Validation failed' }),
    { status: 400 }
  );
}
```

### Error Sanitization

**CRITICAL: Never leak implementation details**

```typescript
try {
  const result = await externalAPI();
  return new Response(JSON.stringify(result), { status: 200 });
} catch (error) {
  // ✅ Good: Detailed server-side log
  console.error('External API failed:', {
    error: error.message,
    stack: error.stack,
    url: error.config?.url,
    timestamp: new Date().toISOString()
  });
  
  // ✅ Good: Generic client response
  return new Response(
    JSON.stringify({ error: 'External service error' }),
    { status: 502 }
  );
}

// ❌ Bad: Exposing internal details
catch (error) {
  return new Response(
    JSON.stringify({ error: error.message, stack: error.stack }),
    { status: 500 }
  );
}
```

### Rate Limiting

```typescript
// Simple in-memory rate limiter
const rateLimits = new Map<string, number[]>();

function checkRateLimit(userId: string, maxRequests = 100): boolean {
  const now = Date.now();
  const windowMs = 60000; // 1 minute
  
  const userRequests = rateLimits.get(userId) || [];
  const recentRequests = userRequests.filter(time => now - time < windowMs);
  
  if (recentRequests.length >= maxRequests) {
    return false; // Rate limit exceeded
  }
  
  recentRequests.push(now);
  rateLimits.set(userId, recentRequests);
  return true;
}
```

## Data Protection

### Sensitive Data Handling

**Never store sensitive data in plain text:**

- ✅ Passwords: Hashed by Supabase Auth
- ✅ API Keys: Stored in environment variables
- ✅ OAuth Tokens: Encrypted in database
- ❌ Credit cards: Not stored (use payment provider)

### Secrets Management

**Environment variables via Supabase:**

```typescript
// Access secrets
const apiKey = Deno.env.get('BC_API_KEY');
const clientSecret = Deno.env.get('BC_CLIENT_SECRET');

// Never log secrets
console.log('API Key:', '***'); // Good
console.log('API Key:', apiKey); // BAD!
```

### SQL Injection Prevention

**Use parameterized queries:**

```typescript
// ✅ Good: Parameterized
const { data } = await supabase
  .from('products')
  .select('*')
  .eq('article_number', userInput);

// ❌ Bad: String concatenation
const query = `SELECT * FROM products WHERE article_number = '${userInput}'`;
```

### XSS Prevention

**React automatically escapes output, but be careful with:**

```tsx
// ✅ Safe: React escapes automatically
<div>{userContent}</div>

// ⚠️ Dangerous: dangerouslySetInnerHTML
<div dangerouslySetInnerHTML={{ __html: userContent }} />

// ✅ Safe: Sanitize first
import DOMPurify from 'dompurify';
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(userContent) }} />
```

## API Security

### CORS Configuration

```typescript
// Edge Function CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Handle OPTIONS request
if (req.method === 'OPTIONS') {
  return new Response('ok', { headers: corsHeaders });
}
```

### Content Security Policy

```html
<!-- In index.html -->
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https:;
  connect-src 'self' https://flpbqdzarplajsnuutha.supabase.co;
">
```

### HTTPS Only

**All production traffic MUST use HTTPS.**

Lovable and Supabase enforce HTTPS by default.

## Security Checklist

### Before Deployment

- [ ] All tables have RLS enabled
- [ ] RLS policies tested with different user roles
- [ ] No secrets in code or Git history
- [ ] Error messages sanitized (no stack traces to client)
- [ ] Input validation on all user inputs
- [ ] SQL injection prevention verified
- [ ] XSS prevention verified
- [ ] Authentication required on all protected routes
- [ ] CORS configured properly
- [ ] Rate limiting implemented for public endpoints

### During Development

- [ ] Code review for security issues
- [ ] Dependencies up to date (no known vulnerabilities)
- [ ] Secrets rotated if exposed
- [ ] Test RLS policies with different users
- [ ] Verify API authentication works
- [ ] Check database indexes for performance

### Regular Audits

- [ ] Review access logs for suspicious activity
- [ ] Check for failed authentication attempts
- [ ] Monitor API usage for anomalies
- [ ] Update dependencies quarterly
- [ ] Review and update RLS policies
- [ ] Rotate API keys and secrets annually

## Incident Response

### If Security Breach Suspected

1. **Immediate Actions**
   - Disable affected user accounts
   - Rotate compromised API keys
   - Review access logs
   - Notify security team

2. **Investigation**
   - Determine scope of breach
   - Identify affected data
   - Document timeline of events

3. **Remediation**
   - Fix vulnerability
   - Restore from backup if needed
   - Re-enable services

4. **Post-Incident**
   - Document lessons learned
   - Update security procedures
   - Notify affected users if required

## Reporting Vulnerabilities

**DO NOT open public issues for security vulnerabilities.**

**Report to**: e.justus@riensch.de

**Include:**
- Description of vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

**Response time**: Within 48 hours

## Security Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Supabase Security Best Practices](https://supabase.com/docs/guides/auth/row-level-security)
- [JWT Security](https://jwt.io/introduction)
- [SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html)

---

**Security is everyone's responsibility. When in doubt, ask.**
