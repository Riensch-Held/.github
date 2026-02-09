-- Shadow SaaS Architecture Tables

-- Track mandant/tenant configurations for migration
CREATE TABLE IF NOT EXISTS public.shadow_mandants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mandant_code TEXT NOT NULL UNIQUE,
  mandant_name TEXT NOT NULL,
  environment_type TEXT NOT NULL CHECK (environment_type IN ('on_premise', 'saas', 'shadow')),
  bc_company_id TEXT,
  bc_tenant_id TEXT,
  is_primary BOOLEAN DEFAULT false,
  migration_status TEXT DEFAULT 'planned' CHECK (migration_status IN ('planned', 'in_progress', 'completed', 'paused')),
  migration_started_at TIMESTAMPTZ,
  migration_completed_at TIMESTAMPTZ,
  sync_enabled BOOLEAN DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  sync_direction TEXT DEFAULT 'bidirectional' CHECK (sync_direction IN ('onprem_to_saas', 'saas_to_onprem', 'bidirectional')),
  config JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Track data replication between environments
CREATE TABLE IF NOT EXISTS public.shadow_sync_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_mandant_id UUID NOT NULL REFERENCES shadow_mandants(id) ON DELETE CASCADE,
  target_mandant_id UUID NOT NULL REFERENCES shadow_mandants(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  sync_direction TEXT NOT NULL CHECK (sync_direction IN ('source_to_target', 'target_to_source', 'bidirectional')),
  sync_interval_minutes INTEGER DEFAULT 60,
  is_active BOOLEAN DEFAULT true,
  field_mapping JSONB DEFAULT '{}',
  filter_criteria JSONB DEFAULT '{}',
  last_sync_at TIMESTAMPTZ,
  last_sync_status TEXT,
  records_synced INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT different_mandants CHECK (source_mandant_id != target_mandant_id)
);

-- Shadow data store for replicated records
CREATE TABLE IF NOT EXISTS public.shadow_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mandant_id UUID NOT NULL REFERENCES shadow_mandants(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  bc_etag TEXT,
  data JSONB NOT NULL,
  source_modified_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ DEFAULT now(),
  sync_mapping_id UUID REFERENCES shadow_sync_mappings(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(mandant_id, entity_type, entity_id)
);

-- Sync history/audit log
CREATE TABLE IF NOT EXISTS public.shadow_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mapping_id UUID REFERENCES shadow_sync_mappings(id),
  mandant_id UUID REFERENCES shadow_mandants(id),
  sync_type TEXT NOT NULL,
  entity_type TEXT,
  status TEXT NOT NULL,
  records_processed INTEGER DEFAULT 0,
  records_created INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  records_failed INTEGER DEFAULT 0,
  error_message TEXT,
  details JSONB,
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER
);

-- Code documentation store
CREATE TABLE IF NOT EXISTS public.code_documentation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  documentation TEXT NOT NULL,
  summary TEXT,
  key_functions JSONB,
  dependencies JSONB,
  ai_model TEXT,
  generated_at TIMESTAMPTZ DEFAULT now(),
  generated_by UUID,
  version INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(file_path, version)
);

-- Enable RLS
ALTER TABLE shadow_mandants ENABLE ROW LEVEL SECURITY;
ALTER TABLE shadow_sync_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE shadow_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE shadow_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE code_documentation ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can manage shadow mandants"
  ON shadow_mandants FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage sync mappings"
  ON shadow_sync_mappings FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can view shadow data"
  ON shadow_data FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service can write shadow data"
  ON shadow_data FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Admins can manage shadow sync logs"
  ON shadow_sync_logs FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated users can view documentation"
  ON code_documentation FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage documentation"
  ON code_documentation FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_shadow_data_mandant_entity ON shadow_data(mandant_id, entity_type);
CREATE INDEX IF NOT EXISTS idx_shadow_data_entity_id ON shadow_data(entity_id);
CREATE INDEX IF NOT EXISTS idx_shadow_sync_logs_mapping ON shadow_sync_logs(mapping_id);
CREATE INDEX IF NOT EXISTS idx_shadow_sync_logs_status ON shadow_sync_logs(status);
CREATE INDEX IF NOT EXISTS idx_code_documentation_path ON code_documentation(file_path);