-- Create BC sync logs table for monitoring
CREATE TABLE IF NOT EXISTS public.bc_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  records_synced INTEGER DEFAULT 0,
  records_failed INTEGER DEFAULT 0,
  error_message TEXT,
  sync_details JSONB,
  triggered_by UUID REFERENCES auth.users(id),
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  duration_seconds INTEGER,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_bc_sync_logs_status ON public.bc_sync_logs(status);
CREATE INDEX IF NOT EXISTS idx_bc_sync_logs_started_at ON public.bc_sync_logs(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_bc_sync_logs_entity_type ON public.bc_sync_logs(entity_type);

-- Enable RLS
ALTER TABLE public.bc_sync_logs ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Admins can view all sync logs"
  ON public.bc_sync_logs
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can insert sync logs"
  ON public.bc_sync_logs
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "System can update sync logs"
  ON public.bc_sync_logs
  FOR UPDATE
  USING (true);

-- Add trigger for updated_at
CREATE TRIGGER update_bc_sync_logs_updated_at
  BEFORE UPDATE ON public.bc_sync_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();