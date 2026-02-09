-- Create enum for task types
CREATE TYPE task_type AS ENUM (
  'sales_report',
  'inventory_sync',
  'payment_reconciliation',
  'intercompany_invoice',
  'fee_report'
);

-- Create enum for task status
CREATE TYPE task_status AS ENUM (
  'pending',
  'running',
  'completed',
  'failed',
  'cancelled'
);

-- Create table for automation task logs
CREATE TABLE automation_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_type task_type NOT NULL,
  task_name TEXT NOT NULL,
  status task_status NOT NULL DEFAULT 'pending',
  tenant_name TEXT,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  duration_seconds INTEGER,
  records_processed INTEGER DEFAULT 0,
  records_failed INTEGER DEFAULT 0,
  error_message TEXT,
  details JSONB,
  triggered_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create table for sync status tracking
CREATE TABLE sync_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL, -- 'shopify', 'amazon', 'business_central', etc.
  tenant_name TEXT,
  last_sync_at TIMESTAMP WITH TIME ZONE,
  sync_status task_status NOT NULL DEFAULT 'pending',
  items_synced INTEGER DEFAULT 0,
  errors_count INTEGER DEFAULT 0,
  next_sync_scheduled TIMESTAMP WITH TIME ZONE,
  sync_interval_minutes INTEGER DEFAULT 60,
  is_active BOOLEAN DEFAULT true,
  error_details JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create table for reconciliation records
CREATE TABLE reconciliation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_name TEXT NOT NULL,
  reconciliation_date DATE NOT NULL,
  platform TEXT NOT NULL,
  total_sales NUMERIC(12, 2) DEFAULT 0,
  total_fees NUMERIC(12, 2) DEFAULT 0,
  net_amount NUMERIC(12, 2) DEFAULT 0,
  payment_status TEXT DEFAULT 'pending',
  discrepancies JSONB,
  reconciled_by UUID REFERENCES auth.users(id),
  reconciled_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE automation_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE sync_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE reconciliation_records ENABLE ROW LEVEL SECURITY;

-- RLS Policies for automation_tasks
CREATE POLICY "Admins can view all automation tasks"
  ON automation_tasks FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert automation tasks"
  ON automation_tasks FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update automation tasks"
  ON automation_tasks FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS Policies for sync_status
CREATE POLICY "Admins can view all sync status"
  ON sync_status FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage sync status"
  ON sync_status FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS Policies for reconciliation_records
CREATE POLICY "Admins can view all reconciliation records"
  ON reconciliation_records FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage reconciliation records"
  ON reconciliation_records FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create indexes
CREATE INDEX idx_automation_tasks_status ON automation_tasks(status);
CREATE INDEX idx_automation_tasks_type ON automation_tasks(task_type);
CREATE INDEX idx_automation_tasks_created ON automation_tasks(created_at DESC);
CREATE INDEX idx_sync_status_platform ON sync_status(platform);
CREATE INDEX idx_sync_status_active ON sync_status(is_active);
CREATE INDEX idx_reconciliation_date ON reconciliation_records(reconciliation_date DESC);
CREATE INDEX idx_reconciliation_tenant ON reconciliation_records(tenant_name);

-- Create trigger for updated_at
CREATE TRIGGER update_automation_tasks_updated_at
  BEFORE UPDATE ON automation_tasks
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER update_sync_status_updated_at
  BEFORE UPDATE ON sync_status
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER update_reconciliation_records_updated_at
  BEFORE UPDATE ON reconciliation_records
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();