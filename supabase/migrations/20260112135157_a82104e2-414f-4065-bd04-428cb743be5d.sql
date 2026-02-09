-- Tighten RLS by removing permissive write policies (WITH CHECK true)

begin;

-- 1) security_scan_results: system writes via service role (RLS bypass); clients must not be able to insert
DROP POLICY IF EXISTS "System can insert security scan results" ON public.security_scan_results;

-- 2) inventory_sync_logs: system writes via service role (RLS bypass); clients must not be able to insert
DROP POLICY IF EXISTS "System can insert inventory logs" ON public.inventory_sync_logs;

-- 3) user_activity_log: allow only inserting rows owned by the current user (prevents forging other users' audit trails)
DROP POLICY IF EXISTS "System can insert activity log" ON public.user_activity_log;

DROP POLICY IF EXISTS "Users can insert their own activity log" ON public.user_activity_log;
CREATE POLICY "Users can insert their own activity log"
ON public.user_activity_log
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 4) user_sessions: allow only inserting/updating rows owned by the current user (prevents session injection/impersonation)
DROP POLICY IF EXISTS "System can insert sessions" ON public.user_sessions;

DROP POLICY IF EXISTS "Users can insert their own sessions" ON public.user_sessions;
CREATE POLICY "Users can insert their own sessions"
ON public.user_sessions
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "System can update sessions" ON public.user_sessions;
DROP POLICY IF EXISTS "Users can update their own sessions" ON public.user_sessions;
CREATE POLICY "Users can update their own sessions"
ON public.user_sessions
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 5) shadow_data: system writes via service role (RLS bypass); clients must not be able to insert
DROP POLICY IF EXISTS "Service can write shadow data" ON public.shadow_data;

commit;