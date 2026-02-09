-- Create EUDR Products table (Articles/SKUs with customs codes)
CREATE TABLE public.eudr_products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  article_number TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  hs_code TEXT NOT NULL, -- 6-digit HS code
  cn_code TEXT NOT NULL, -- 8-digit CN code
  taric_code TEXT NOT NULL, -- 10-digit TARIC code
  national_code TEXT, -- Optional 11th digit
  product_category TEXT NOT NULL, -- e.g., "paper_roll", "filter", "wood_product"
  is_ex_position BOOLEAN DEFAULT false, -- If position has non-EUDR items
  requires_y129 BOOLEAN DEFAULT false, -- Y129 declaration flag
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create EUDR DDS Statements table
CREATE TABLE public.eudr_dds_statements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  dds_reference_number TEXT NOT NULL UNIQUE, -- C717 reference
  verification_number TEXT, -- TRACES verification number
  submission_date TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  risk_class TEXT, -- low, standard, enhanced
  total_quantity_kg NUMERIC NOT NULL,
  remaining_quantity_kg NUMERIC NOT NULL, -- For "in excess" tracking
  can_reuse BOOLEAN DEFAULT true, -- Annual/multi-shipment DDS
  harvest_country TEXT NOT NULL,
  species TEXT NOT NULL,
  first_processing_date DATE NOT NULL,
  operator_name TEXT NOT NULL,
  operator_address TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create EUDR Geodata table (coordinates for plots)
CREATE TABLE public.eudr_geodata (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  dds_id UUID NOT NULL REFERENCES public.eudr_dds_statements(id) ON DELETE CASCADE,
  plot_identifier TEXT NOT NULL,
  area_hectares NUMERIC NOT NULL,
  geometry_type TEXT NOT NULL, -- 'point' or 'polygon'
  coordinates JSONB NOT NULL, -- GeoJSON coordinates
  latitude NUMERIC, -- For single point
  longitude NUMERIC, -- For single point
  country TEXT NOT NULL,
  region TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create EUDR Lots table (batches linking products to DDS)
CREATE TABLE public.eudr_lots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lot_number TEXT NOT NULL UNIQUE,
  product_id UUID NOT NULL REFERENCES public.eudr_products(id) ON DELETE RESTRICT,
  dds_id UUID NOT NULL REFERENCES public.eudr_dds_statements(id) ON DELETE RESTRICT,
  quantity_kg NUMERIC NOT NULL,
  purchase_date DATE NOT NULL,
  supplier_name TEXT NOT NULL,
  supplier_country TEXT NOT NULL,
  fsc_certificate_number TEXT,
  fsc_certificate_expiry DATE,
  customs_cleared BOOLEAN DEFAULT false,
  customs_clearance_date TIMESTAMP WITH TIME ZONE,
  c717_submitted BOOLEAN DEFAULT false, -- DDS ref submitted to customs
  y129_declared BOOLEAN DEFAULT false, -- Y129 declaration if applicable
  document_hash TEXT, -- SHA-256 hash for document verification
  dms_link TEXT, -- Link to document management system
  status TEXT DEFAULT 'active', -- active, consumed, expired
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create EUDR Documents table
CREATE TABLE public.eudr_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  related_entity_type TEXT NOT NULL, -- 'dds', 'lot', 'product'
  related_entity_id UUID NOT NULL,
  document_type TEXT NOT NULL, -- 'fsc_certificate', 'geodata_file', 'customs_declaration', 'other'
  file_name TEXT NOT NULL,
  file_path TEXT, -- Storage path
  file_url TEXT,
  file_hash TEXT, -- SHA-256
  upload_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  uploaded_by UUID REFERENCES auth.users(id),
  expiry_date DATE,
  notes TEXT
);

-- Create EUDR Consumption Log (tracking "in excess" usage)
CREATE TABLE public.eudr_consumption_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  dds_id UUID NOT NULL REFERENCES public.eudr_dds_statements(id) ON DELETE CASCADE,
  lot_id UUID REFERENCES public.eudr_lots(id),
  quantity_consumed_kg NUMERIC NOT NULL,
  consumption_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  reference_document TEXT,
  notes TEXT
);

-- Enable RLS on all tables
ALTER TABLE public.eudr_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eudr_dds_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eudr_geodata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eudr_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eudr_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eudr_consumption_log ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Admin-only access for EUDR management
CREATE POLICY "Admins can manage EUDR products"
  ON public.eudr_products FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage EUDR DDS statements"
  ON public.eudr_dds_statements FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage EUDR geodata"
  ON public.eudr_geodata FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage EUDR lots"
  ON public.eudr_lots FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can manage EUDR documents"
  ON public.eudr_documents FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view EUDR consumption log"
  ON public.eudr_consumption_log FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create indexes for performance
CREATE INDEX idx_eudr_products_article ON public.eudr_products(article_number);
CREATE INDEX idx_eudr_dds_reference ON public.eudr_dds_statements(dds_reference_number);
CREATE INDEX idx_eudr_lots_lot_number ON public.eudr_lots(lot_number);
CREATE INDEX idx_eudr_lots_product ON public.eudr_lots(product_id);
CREATE INDEX idx_eudr_lots_dds ON public.eudr_lots(dds_id);
CREATE INDEX idx_eudr_geodata_dds ON public.eudr_geodata(dds_id);
CREATE INDEX idx_eudr_consumption_dds ON public.eudr_consumption_log(dds_id);

-- Create trigger for updated_at
CREATE TRIGGER update_eudr_products_updated_at
  BEFORE UPDATE ON public.eudr_products
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_eudr_dds_updated_at
  BEFORE UPDATE ON public.eudr_dds_statements
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_eudr_geodata_updated_at
  BEFORE UPDATE ON public.eudr_geodata
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_eudr_lots_updated_at
  BEFORE UPDATE ON public.eudr_lots
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();