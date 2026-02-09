-- SendCloud Integration Tables

-- Table for storing SendCloud shipments
CREATE TABLE sendcloud_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sendcloud_shipment_id TEXT NOT NULL UNIQUE,
  shopify_order_id UUID REFERENCES shopify_orders(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL,
  parcel_id TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  carrier_name TEXT,
  carrier_code TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  weight_kg NUMERIC,
  label_url TEXT,
  label_format TEXT,
  shipment_date TIMESTAMP WITH TIME ZONE,
  estimated_delivery_date TIMESTAMP WITH TIME ZONE,
  actual_delivery_date TIMESTAMP WITH TIME ZONE,
  country_from TEXT,
  country_to TEXT,
  address_to JSONB,
  shipping_cost NUMERIC,
  currency TEXT DEFAULT 'EUR',
  metadata JSONB,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Table for platform financial reconciliation
CREATE TABLE platform_reconciliation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform_name TEXT NOT NULL, -- 'shopify', 'faire', 'ankorstore', 'orderchamp', 'amazon'
  reconciliation_period_start DATE NOT NULL,
  reconciliation_period_end DATE NOT NULL,
  total_orders INTEGER DEFAULT 0,
  gross_sales NUMERIC DEFAULT 0,
  platform_fees NUMERIC DEFAULT 0,
  shipping_fees NUMERIC DEFAULT 0,
  transaction_fees NUMERIC DEFAULT 0,
  commissions NUMERIC DEFAULT 0,
  refunds NUMERIC DEFAULT 0,
  net_payout NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'EUR',
  payout_date DATE,
  payout_status TEXT DEFAULT 'pending', -- 'pending', 'paid', 'reconciled'
  import_file_path TEXT,
  raw_data JSONB,
  ai_analysis JSONB,
  anomalies_detected JSONB,
  notes TEXT,
  reconciled_by UUID REFERENCES auth.users(id),
  reconciled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Table for tracking SendCloud cabinet inventory (SendCloud-Schrank)
CREATE TABLE sendcloud_cabinet_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  article_number TEXT NOT NULL,
  product_name TEXT NOT NULL,
  current_quantity INTEGER NOT NULL DEFAULT 0,
  min_quantity INTEGER NOT NULL DEFAULT 10,
  max_quantity INTEGER NOT NULL DEFAULT 100,
  unit_of_measure TEXT NOT NULL DEFAULT 'STK',
  location_code TEXT NOT NULL DEFAULT 'SENDCLOUD-CABINET',
  bin_code TEXT,
  last_restocked_at TIMESTAMP WITH TIME ZONE,
  last_restocked_by UUID REFERENCES auth.users(id),
  last_restocked_quantity INTEGER,
  needs_restocking BOOLEAN GENERATED ALWAYS AS (current_quantity < min_quantity) STORED,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(product_id, location_code)
);

-- Indexes for performance
CREATE INDEX idx_sendcloud_shipments_order ON sendcloud_shipments(shopify_order_id);
CREATE INDEX idx_sendcloud_shipments_tracking ON sendcloud_shipments(tracking_number);
CREATE INDEX idx_sendcloud_shipments_status ON sendcloud_shipments(status);
CREATE INDEX idx_sendcloud_shipments_date ON sendcloud_shipments(shipment_date);
CREATE INDEX idx_platform_reconciliation_period ON platform_reconciliation(platform_name, reconciliation_period_start, reconciliation_period_end);
CREATE INDEX idx_platform_reconciliation_payout ON platform_reconciliation(payout_status, payout_date);
CREATE INDEX idx_sendcloud_cabinet_restocking ON sendcloud_cabinet_inventory(needs_restocking) WHERE needs_restocking = true;

-- Enable RLS
ALTER TABLE sendcloud_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_reconciliation ENABLE ROW LEVEL SECURITY;
ALTER TABLE sendcloud_cabinet_inventory ENABLE ROW LEVEL SECURITY;

-- RLS Policies for SendCloud shipments
CREATE POLICY "Admins can manage SendCloud shipments"
  ON sendcloud_shipments FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS Policies for platform reconciliation
CREATE POLICY "Admins can manage platform reconciliation"
  ON platform_reconciliation FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS Policies for SendCloud cabinet inventory
CREATE POLICY "Admins can manage cabinet inventory"
  ON sendcloud_cabinet_inventory FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view cabinet inventory"
  ON sendcloud_cabinet_inventory FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_sendcloud_shipments_updated_at
  BEFORE UPDATE ON sendcloud_shipments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_platform_reconciliation_updated_at
  BEFORE UPDATE ON platform_reconciliation
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sendcloud_cabinet_inventory_updated_at
  BEFORE UPDATE ON sendcloud_cabinet_inventory
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();