-- Remove overly permissive 'System' RLS policies that allow any authenticated user to manipulate data

-- 1. Fix bc_sync_logs table
DROP POLICY IF EXISTS "System can insert sync logs" ON public.bc_sync_logs;
DROP POLICY IF EXISTS "System can update sync logs" ON public.bc_sync_logs;

-- Create SECURITY DEFINER function for inserting sync logs
CREATE OR REPLACE FUNCTION public.insert_sync_log(
  p_schedule_id UUID,
  p_sync_status TEXT,
  p_records_processed INTEGER DEFAULT 0,
  p_records_failed INTEGER DEFAULT 0,
  p_error_details JSONB DEFAULT NULL
)
RETURNS UUID
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO bc_sync_logs (
    schedule_id,
    sync_status,
    records_processed,
    records_failed,
    error_details
  ) VALUES (
    p_schedule_id,
    p_sync_status,
    p_records_processed,
    p_records_failed,
    p_error_details
  ) RETURNING id INTO v_log_id;
  
  RETURN v_log_id;
END;
$$;

-- 2. Fix bc_api_call_logs table
DROP POLICY IF EXISTS "System can insert API logs" ON public.bc_api_call_logs;

-- 3. Fix bc_synced_data table
DROP POLICY IF EXISTS "System can manage synced data" ON public.bc_synced_data;

-- 4. Fix notifications table
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications;

-- Create SECURITY DEFINER function for inserting notifications
CREATE OR REPLACE FUNCTION public.insert_notification(
  p_user_id UUID,
  p_title TEXT,
  p_message TEXT,
  p_type TEXT DEFAULT 'info',
  p_related_id TEXT DEFAULT NULL
)
RETURNS UUID
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_notification_id UUID;
BEGIN
  -- Validate inputs
  IF p_user_id IS NULL OR p_title IS NULL OR p_message IS NULL THEN
    RAISE EXCEPTION 'user_id, title, and message are required';
  END IF;
  
  IF length(p_title) > 200 THEN
    RAISE EXCEPTION 'title must be 200 characters or less';
  END IF;
  
  IF length(p_message) > 1000 THEN
    RAISE EXCEPTION 'message must be 1000 characters or less';
  END IF;
  
  INSERT INTO notifications (
    user_id,
    title,
    message,
    type,
    related_id,
    read
  ) VALUES (
    p_user_id,
    p_title,
    p_message,
    p_type,
    p_related_id,
    false
  ) RETURNING id INTO v_notification_id;
  
  RETURN v_notification_id;
END;
$$;

-- Grant execute permissions to service role for the functions
GRANT EXECUTE ON FUNCTION public.insert_sync_log TO service_role;
GRANT EXECUTE ON FUNCTION public.insert_notification TO service_role;

-- Note: Service role key bypasses RLS, so Edge Functions can still write to bc_api_call_logs
-- directly without needing a wrapper function, as they use service role key