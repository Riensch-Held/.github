-- Create table for BC connection configuration
CREATE TABLE IF NOT EXISTS public.bc_connection_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id text NOT NULL,
  client_id text NOT NULL,
  environment text NOT NULL DEFAULT 'Production',
  company_id text NOT NULL,
  is_active boolean DEFAULT true,
  last_test_at timestamp with time zone,
  last_test_success boolean,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Create table for BC synchronization logs
CREATE TABLE IF NOT EXISTS public.bc_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_type text NOT NULL,
  entity_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  records_synced integer DEFAULT 0,
  records_failed integer DEFAULT 0,
  error_message text,
  started_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  duration_seconds integer,
  triggered_by uuid REFERENCES auth.users(id),
  sync_details jsonb
);

-- Enable RLS
ALTER TABLE public.bc_connection_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bc_sync_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for bc_connection_config
CREATE POLICY "Admins can manage BC connection config"
  ON public.bc_connection_config
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view BC connection config"
  ON public.bc_connection_config
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS Policies for bc_sync_logs
CREATE POLICY "Admins can view BC sync logs"
  ON public.bc_sync_logs
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert BC sync logs"
  ON public.bc_sync_logs
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update BC sync logs"
  ON public.bc_sync_logs
  FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create trigger for updated_at
CREATE TRIGGER update_bc_connection_config_updated_at
  BEFORE UPDATE ON public.bc_connection_config
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();