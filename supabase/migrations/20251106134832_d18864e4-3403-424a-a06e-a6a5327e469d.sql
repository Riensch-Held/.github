-- Create table for BC OData API configurations
CREATE TABLE IF NOT EXISTS bc_odata_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_name text NOT NULL,
  base_url text NOT NULL,
  company_name text NOT NULL,
  auth_type text NOT NULL DEFAULT 'basic',
  username text,
  client_id text,
  tenant_id text,
  use_ntlm boolean DEFAULT false,
  is_active boolean DEFAULT true,
  is_on_premise boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  last_tested_at timestamp with time zone,
  last_test_success boolean,
  CONSTRAINT unique_config_name UNIQUE(config_name)
);

-- Create table for BC API endpoints (pages)
CREATE TABLE IF NOT EXISTS bc_api_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_id uuid REFERENCES bc_odata_config(id) ON DELETE CASCADE,
  endpoint_name text NOT NULL,
  entity_set text NOT NULL,
  description text,
  table_name text,
  page_type text,
  is_custom boolean DEFAULT false,
  is_active boolean DEFAULT true,
  last_sync_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT unique_endpoint UNIQUE(config_id, entity_set)
);

-- Create table for API call logs
CREATE TABLE IF NOT EXISTS bc_api_call_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_id uuid REFERENCES bc_odata_config(id) ON DELETE CASCADE,
  endpoint_id uuid REFERENCES bc_api_endpoints(id) ON DELETE SET NULL,
  method text NOT NULL,
  endpoint_path text NOT NULL,
  request_body jsonb,
  response_status integer,
  response_body jsonb,
  error_message text,
  duration_ms integer,
  called_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone DEFAULT now()
);

-- Add indexes
CREATE INDEX idx_bc_odata_config_active ON bc_odata_config(is_active);
CREATE INDEX idx_bc_api_endpoints_config ON bc_api_endpoints(config_id);
CREATE INDEX idx_bc_api_endpoints_active ON bc_api_endpoints(is_active);
CREATE INDEX idx_bc_api_call_logs_config ON bc_api_call_logs(config_id);
CREATE INDEX idx_bc_api_call_logs_created ON bc_api_call_logs(created_at DESC);

-- Enable RLS
ALTER TABLE bc_odata_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE bc_api_endpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE bc_api_call_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies for bc_odata_config
CREATE POLICY "Admins can manage OData config"
  ON bc_odata_config FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- RLS policies for bc_api_endpoints
CREATE POLICY "Admins can manage API endpoints"
  ON bc_api_endpoints FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- RLS policies for bc_api_call_logs
CREATE POLICY "Admins can view API logs"
  ON bc_api_call_logs FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "System can insert API logs"
  ON bc_api_call_logs FOR INSERT
  WITH CHECK (true);

-- Triggers for updated_at
CREATE TRIGGER update_bc_odata_config_updated_at
  BEFORE UPDATE ON bc_odata_config
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER update_bc_api_endpoints_updated_at
  BEFORE UPDATE ON bc_api_endpoints
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();