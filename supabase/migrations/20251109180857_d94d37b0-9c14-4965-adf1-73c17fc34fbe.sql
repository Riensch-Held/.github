-- Create table to store security scan results
CREATE TABLE IF NOT EXISTS security_scan_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  scan_type TEXT NOT NULL DEFAULT 'scheduled',
  total_findings INTEGER NOT NULL DEFAULT 0,
  critical_findings INTEGER NOT NULL DEFAULT 0,
  high_findings INTEGER NOT NULL DEFAULT 0,
  medium_findings INTEGER NOT NULL DEFAULT 0,
  low_findings INTEGER NOT NULL DEFAULT 0,
  findings_summary JSONB,
  scan_duration_ms INTEGER,
  triggered_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE security_scan_results ENABLE ROW LEVEL SECURITY;

-- Policy: Only admins can view scan results
CREATE POLICY "Admins can view security scan results"
  ON security_scan_results
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_roles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Policy: System can insert scan results
CREATE POLICY "System can insert security scan results"
  ON security_scan_results
  FOR INSERT
  WITH CHECK (true);

-- Index for faster queries
CREATE INDEX idx_security_scan_results_date ON security_scan_results(scan_date DESC);

COMMENT ON TABLE security_scan_results IS 
'Stores historical security scan results for tracking trends and compliance';