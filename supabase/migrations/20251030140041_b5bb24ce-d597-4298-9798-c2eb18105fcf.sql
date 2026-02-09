-- Create table for product packaging units
CREATE TABLE public.product_units (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  article_number TEXT NOT NULL,
  unit_code TEXT NOT NULL, -- VKT L, VKT M, VKT S
  quantity_per_unit INTEGER NOT NULL DEFAULT 0,
  quantity_rounding_precision INTEGER DEFAULT 0,
  length_cm NUMERIC,
  width_cm NUMERIC,
  height_cm NUMERIC,
  volume_cm3 NUMERIC,
  weight_g NUMERIC,
  gtin TEXT, -- Barcode/EAN
  packaging_type TEXT,
  packaging_code TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.product_units ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Admins can manage product units"
  ON public.product_units
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view active product units"
  ON public.product_units
  FOR SELECT
  USING (is_active = true);

-- Add indexes for performance
CREATE INDEX idx_product_units_product_id ON public.product_units(product_id);
CREATE INDEX idx_product_units_article_number ON public.product_units(article_number);
CREATE INDEX idx_product_units_gtin ON public.product_units(gtin);

-- Add trigger for updated_at
CREATE TRIGGER update_product_units_updated_at
  BEFORE UPDATE ON public.product_units
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();