-- Create audit_logs table for tracking vacation stats changes
CREATE TABLE IF NOT EXISTS public.vacation_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  changed_by UUID NOT NULL REFERENCES auth.users(id),
  field_changed TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  change_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.vacation_audit_logs ENABLE ROW LEVEL SECURITY;

-- Admins can view all audit logs
CREATE POLICY "Admins can view all audit logs"
ON public.vacation_audit_logs
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Admins can insert audit logs
CREATE POLICY "Admins can insert audit logs"
ON public.vacation_audit_logs
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'));

-- Users can view their own audit logs
CREATE POLICY "Users can view their own audit logs"
ON public.vacation_audit_logs
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Create index for better performance
CREATE INDEX idx_vacation_audit_logs_user_id ON public.vacation_audit_logs(user_id);
CREATE INDEX idx_vacation_audit_logs_created_at ON public.vacation_audit_logs(created_at DESC);