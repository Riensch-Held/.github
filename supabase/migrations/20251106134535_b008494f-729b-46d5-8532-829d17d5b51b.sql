-- Create table to track sync conflicts
CREATE TABLE IF NOT EXISTS bc_sync_conflicts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  conflict_type text NOT NULL,
  field_name text NOT NULL,
  bc_value jsonb,
  shopify_value jsonb,
  current_value jsonb,
  status text NOT NULL DEFAULT 'pending',
  resolved_by uuid REFERENCES auth.users(id),
  resolved_at timestamp with time zone,
  resolution_action text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  article_number text,
  product_name text,
  severity text DEFAULT 'medium',
  auto_resolvable boolean DEFAULT false,
  notes text
);

-- Add indexes for better query performance
CREATE INDEX idx_bc_sync_conflicts_status ON bc_sync_conflicts(status);
CREATE INDEX idx_bc_sync_conflicts_entity ON bc_sync_conflicts(entity_type, entity_id);
CREATE INDEX idx_bc_sync_conflicts_created ON bc_sync_conflicts(created_at DESC);
CREATE INDEX idx_bc_sync_conflicts_article ON bc_sync_conflicts(article_number);

-- Enable RLS
ALTER TABLE bc_sync_conflicts ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Admins can view all conflicts"
  ON bc_sync_conflicts FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert conflicts"
  ON bc_sync_conflicts FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update conflicts"
  ON bc_sync_conflicts FOR UPDATE
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete conflicts"
  ON bc_sync_conflicts FOR DELETE
  USING (has_role(auth.uid(), 'admin'));

-- Trigger for updated_at
CREATE TRIGGER update_bc_sync_conflicts_updated_at
  BEFORE UPDATE ON bc_sync_conflicts
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();