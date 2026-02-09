-- Create table for BC OData sync configurations
CREATE TABLE IF NOT EXISTS bc_sync_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_id uuid REFERENCES bc_odata_config(id) ON DELETE CASCADE,
  endpoint_id uuid REFERENCES bc_api_endpoints(id) ON DELETE CASCADE,
  sync_enabled boolean DEFAULT true,
  sync_interval_minutes integer DEFAULT 60,
  last_sync_at timestamp with time zone,
  last_sync_status text,
  last_sync_records integer DEFAULT 0,
  next_sync_at timestamp with time zone,
  auto_sync boolean DEFAULT false,
  sync_filter text, -- OData filter to apply
  created_by uuid,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Create table for synced BC data (generic structure)
CREATE TABLE IF NOT EXISTS bc_synced_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_schedule_id uuid REFERENCES bc_sync_schedules(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id text NOT NULL, -- BC entity ID
  data jsonb NOT NULL, -- Full entity data from BC
  bc_last_modified timestamp with time zone,
  synced_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  UNIQUE(sync_schedule_id, entity_id)
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_bc_synced_data_entity ON bc_synced_data(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_bc_synced_data_sync ON bc_synced_data(sync_schedule_id);
CREATE INDEX IF NOT EXISTS idx_bc_sync_schedules_next_sync ON bc_sync_schedules(next_sync_at) WHERE sync_enabled = true;

-- Add trigger for updated_at
CREATE TRIGGER update_bc_sync_schedules_updated_at
  BEFORE UPDATE ON bc_sync_schedules
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER update_bc_synced_data_updated_at
  BEFORE UPDATE ON bc_synced_data
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

-- RLS policies
ALTER TABLE bc_sync_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE bc_synced_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage sync schedules"
  ON bc_sync_schedules FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view synced data"
  ON bc_synced_data FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can manage synced data"
  ON bc_synced_data FOR ALL
  USING (true);