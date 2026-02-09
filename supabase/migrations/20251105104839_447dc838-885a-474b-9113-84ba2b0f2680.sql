-- Create DESADV messages table
CREATE TABLE IF NOT EXISTS public.desadv_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- BC identifiers
  bc_document_id TEXT NOT NULL,
  bc_document_number TEXT NOT NULL,
  bc_last_modified TIMESTAMPTZ,
  
  -- DESADV header information
  despatch_advice_number TEXT NOT NULL UNIQUE,
  despatch_date DATE NOT NULL,
  delivery_date DATE,
  
  -- Parties
  supplier_name TEXT NOT NULL,
  supplier_gln TEXT,
  supplier_address TEXT,
  consignee_name TEXT NOT NULL,
  consignee_gln TEXT,
  consignee_address TEXT,
  
  -- Shipment details
  shipment_id TEXT,
  carrier_name TEXT,
  tracking_number TEXT,
  transport_mode TEXT,
  gross_weight_kg NUMERIC,
  net_weight_kg NUMERIC,
  number_of_packages INTEGER,
  
  -- EUDR linkage
  eudr_lot_id UUID REFERENCES public.eudr_lots(id) ON DELETE SET NULL,
  eudr_dds_id UUID REFERENCES public.eudr_dds_statements(id) ON DELETE SET NULL,
  
  -- Status and processing
  status TEXT NOT NULL DEFAULT 'received',
  processed BOOLEAN DEFAULT false,
  processed_at TIMESTAMPTZ,
  
  -- Line items (stored as JSONB for flexibility)
  line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Additional data
  notes TEXT,
  edi_raw_data TEXT,
  
  -- Sync metadata
  synced_at TIMESTAMPTZ DEFAULT now(),
  sync_status TEXT DEFAULT 'synced',
  
  -- Audit fields
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_desadv_bc_document_id ON public.desadv_messages(bc_document_id);
CREATE INDEX idx_desadv_despatch_number ON public.desadv_messages(despatch_advice_number);
CREATE INDEX idx_desadv_eudr_lot ON public.desadv_messages(eudr_lot_id);
CREATE INDEX idx_desadv_eudr_dds ON public.desadv_messages(eudr_dds_id);
CREATE INDEX idx_desadv_status ON public.desadv_messages(status);
CREATE INDEX idx_desadv_despatch_date ON public.desadv_messages(despatch_date);

-- Enable RLS
ALTER TABLE public.desadv_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can manage DESADV messages"
  ON public.desadv_messages
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view all DESADV messages"
  ON public.desadv_messages
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Add DESADV to sync schedules
INSERT INTO public.sync_schedules (entity_type, interval_minutes, is_enabled)
VALUES ('desadv', 60, false)
ON CONFLICT (entity_type) DO NOTHING;

-- Create trigger for updated_at
CREATE TRIGGER handle_desadv_updated_at
  BEFORE UPDATE ON public.desadv_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Enable realtime for DESADV messages
ALTER TABLE public.desadv_messages REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.desadv_messages;