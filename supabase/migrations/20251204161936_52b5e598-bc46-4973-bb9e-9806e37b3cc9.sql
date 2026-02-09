-- Phase 1: SECURITY DEFINER function for API call logs
CREATE OR REPLACE FUNCTION public.insert_api_call_log(
  p_config_id uuid DEFAULT NULL,
  p_endpoint_id uuid DEFAULT NULL,
  p_method text DEFAULT 'GET',
  p_endpoint_path text DEFAULT '',
  p_request_body jsonb DEFAULT NULL,
  p_response_status integer DEFAULT NULL,
  p_response_body jsonb DEFAULT NULL,
  p_error_message text DEFAULT NULL,
  p_duration_ms integer DEFAULT NULL,
  p_called_by uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO bc_api_call_logs (
    config_id,
    endpoint_id,
    method,
    endpoint_path,
    request_body,
    response_status,
    response_body,
    error_message,
    duration_ms,
    called_by
  ) VALUES (
    p_config_id,
    p_endpoint_id,
    p_method,
    p_endpoint_path,
    p_request_body,
    p_response_status,
    p_response_body,
    p_error_message,
    p_duration_ms,
    p_called_by
  ) RETURNING id INTO v_log_id;
  
  RETURN v_log_id;
END;
$$;

-- Phase 1: SECURITY DEFINER function for webhook logs
CREATE OR REPLACE FUNCTION public.insert_webhook_log(
  p_subscription_id text,
  p_change_type text,
  p_resource text,
  p_client_state text DEFAULT NULL,
  p_resource_data jsonb DEFAULT NULL,
  p_error_message text DEFAULT NULL,
  p_processed boolean DEFAULT false,
  p_sync_log_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO bc_webhook_logs (
    subscription_id,
    change_type,
    resource,
    client_state,
    resource_data,
    error_message,
    processed,
    sync_log_id
  ) VALUES (
    p_subscription_id,
    p_change_type,
    p_resource,
    p_client_state,
    p_resource_data,
    p_error_message,
    p_processed,
    p_sync_log_id
  ) RETURNING id INTO v_log_id;
  
  RETURN v_log_id;
END;
$$;

-- Phase 2: Create edge_function_logs table for persistent Edge Function logging
CREATE TABLE IF NOT EXISTS public.edge_function_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  function_name TEXT NOT NULL,
  log_level TEXT NOT NULL CHECK (log_level IN ('debug', 'info', 'warn', 'error')),
  message TEXT NOT NULL,
  context JSONB DEFAULT NULL,
  execution_id TEXT DEFAULT NULL,
  duration_ms INTEGER DEFAULT NULL,
  user_id UUID DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on edge_function_logs
ALTER TABLE public.edge_function_logs ENABLE ROW LEVEL SECURITY;

-- RLS policy: Admins can view all edge function logs
CREATE POLICY "Admins can view edge function logs"
ON public.edge_function_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for faster queries
CREATE INDEX idx_edge_function_logs_function_name ON public.edge_function_logs(function_name);
CREATE INDEX idx_edge_function_logs_created_at ON public.edge_function_logs(created_at DESC);
CREATE INDEX idx_edge_function_logs_level ON public.edge_function_logs(log_level);

-- Phase 2: SECURITY DEFINER function for edge function logs
CREATE OR REPLACE FUNCTION public.insert_edge_function_log(
  p_function_name text,
  p_log_level text,
  p_message text,
  p_context jsonb DEFAULT NULL,
  p_execution_id text DEFAULT NULL,
  p_duration_ms integer DEFAULT NULL,
  p_user_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_log_id UUID;
BEGIN
  -- Validate log level
  IF p_log_level NOT IN ('debug', 'info', 'warn', 'error') THEN
    p_log_level := 'info';
  END IF;
  
  INSERT INTO edge_function_logs (
    function_name,
    log_level,
    message,
    context,
    execution_id,
    duration_ms,
    user_id
  ) VALUES (
    p_function_name,
    p_log_level,
    p_message,
    p_context,
    p_execution_id,
    p_duration_ms,
    p_user_id
  ) RETURNING id INTO v_log_id;
  
  RETURN v_log_id;
END;
$$;

-- Phase 4: Create archive tables
CREATE TABLE IF NOT EXISTS public.bc_api_call_logs_archive (
  LIKE public.bc_api_call_logs INCLUDING ALL
);

CREATE TABLE IF NOT EXISTS public.edge_function_logs_archive (
  LIKE public.edge_function_logs INCLUDING ALL
);

-- Enable RLS on archive tables
ALTER TABLE public.bc_api_call_logs_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.edge_function_logs_archive ENABLE ROW LEVEL SECURITY;

-- RLS policies for archive tables
CREATE POLICY "Admins can view API logs archive"
ON public.bc_api_call_logs_archive
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view edge function logs archive"
ON public.edge_function_logs_archive
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Function to archive and cleanup old logs
CREATE OR REPLACE FUNCTION public.archive_old_logs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_api_archived INTEGER := 0;
  v_edge_archived INTEGER := 0;
  v_api_deleted INTEGER := 0;
  v_edge_deleted INTEGER := 0;
BEGIN
  -- Archive API call logs older than 30 days
  WITH moved AS (
    DELETE FROM bc_api_call_logs
    WHERE created_at < NOW() - INTERVAL '30 days'
    RETURNING *
  )
  INSERT INTO bc_api_call_logs_archive
  SELECT * FROM moved;
  GET DIAGNOSTICS v_api_archived = ROW_COUNT;
  
  -- Archive edge function logs older than 30 days
  WITH moved AS (
    DELETE FROM edge_function_logs
    WHERE created_at < NOW() - INTERVAL '30 days'
    RETURNING *
  )
  INSERT INTO edge_function_logs_archive
  SELECT * FROM moved;
  GET DIAGNOSTICS v_edge_archived = ROW_COUNT;
  
  -- Delete archive entries older than 90 days
  DELETE FROM bc_api_call_logs_archive
  WHERE created_at < NOW() - INTERVAL '90 days';
  GET DIAGNOSTICS v_api_deleted = ROW_COUNT;
  
  DELETE FROM edge_function_logs_archive
  WHERE created_at < NOW() - INTERVAL '90 days';
  GET DIAGNOSTICS v_edge_deleted = ROW_COUNT;
  
  RETURN jsonb_build_object(
    'api_logs_archived', v_api_archived,
    'edge_logs_archived', v_edge_archived,
    'api_archive_deleted', v_api_deleted,
    'edge_archive_deleted', v_edge_deleted,
    'executed_at', now()
  );
END;
$$;