-- Create audit table for tracking all DDS quantity changes
CREATE TABLE IF NOT EXISTS public.eudr_dds_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dds_id uuid NOT NULL REFERENCES eudr_dds_statements(id) ON DELETE CASCADE,
  operation text NOT NULL CHECK (operation IN ('create', 'consume', 'adjust', 'refund')),
  quantity_change numeric NOT NULL,
  previous_remaining numeric NOT NULL,
  new_remaining numeric NOT NULL,
  changed_by uuid REFERENCES auth.users(id),
  changed_at timestamptz DEFAULT now(),
  reference_lot_id uuid REFERENCES eudr_lots(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.eudr_dds_audit ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Admins can view all audit logs
CREATE POLICY "Admins can view DDS audit logs"
ON public.eudr_dds_audit FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for performance
CREATE INDEX idx_eudr_dds_audit_dds_id ON public.eudr_dds_audit(dds_id);
CREATE INDEX idx_eudr_dds_audit_changed_at ON public.eudr_dds_audit(changed_at DESC);

-- Trigger function to automatically log DDS changes
CREATE OR REPLACE FUNCTION public.log_dds_quantity_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only log if remaining_quantity_kg changed
  IF TG_OP = 'UPDATE' AND OLD.remaining_quantity_kg != NEW.remaining_quantity_kg THEN
    INSERT INTO eudr_dds_audit (
      dds_id,
      operation,
      quantity_change,
      previous_remaining,
      new_remaining,
      changed_by,
      notes
    ) VALUES (
      NEW.id,
      'adjust',
      NEW.remaining_quantity_kg - OLD.remaining_quantity_kg,
      OLD.remaining_quantity_kg,
      NEW.remaining_quantity_kg,
      auth.uid(),
      'Automatic audit log from DDS update'
    );
  ELSIF TG_OP = 'INSERT' THEN
    INSERT INTO eudr_dds_audit (
      dds_id,
      operation,
      quantity_change,
      previous_remaining,
      new_remaining,
      changed_by,
      notes
    ) VALUES (
      NEW.id,
      'create',
      NEW.total_quantity_kg,
      0,
      NEW.remaining_quantity_kg,
      NEW.created_by,
      'Initial DDS creation'
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS dds_quantity_audit ON eudr_dds_statements;
CREATE TRIGGER dds_quantity_audit
AFTER INSERT OR UPDATE ON eudr_dds_statements
FOR EACH ROW
EXECUTE FUNCTION log_dds_quantity_change();