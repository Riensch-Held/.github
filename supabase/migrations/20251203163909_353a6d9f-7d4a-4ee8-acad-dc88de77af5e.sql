-- Create product pricing catalog table for RAG system
CREATE TABLE public.product_pricing_catalog (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  article_number TEXT NOT NULL UNIQUE,
  product_name TEXT NOT NULL,
  unit_price NUMERIC NOT NULL,
  category TEXT,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.product_pricing_catalog ENABLE ROW LEVEL SECURITY;

-- Admin can manage catalog
CREATE POLICY "Admins can manage product catalog"
ON public.product_pricing_catalog
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- Authenticated users can view catalog
CREATE POLICY "Users can view product catalog"
ON public.product_pricing_catalog
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Create index for fast lookups
CREATE INDEX idx_product_pricing_article ON public.product_pricing_catalog(article_number);
CREATE INDEX idx_product_pricing_name ON public.product_pricing_catalog USING gin(to_tsvector('german', product_name));

-- Trigger for updated_at
CREATE TRIGGER update_product_pricing_updated_at
BEFORE UPDATE ON public.product_pricing_catalog
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Insert initial product data from Excel
INSERT INTO public.product_pricing_catalog (article_number, product_name, unit_price, category) VALUES
('420.15.00', 'finum TEABAR', 1.18, 'Tea Accessories'),
('420.21.12', 'aromatreu M 24er UKT', 1.18, 'Tea Accessories'),
('420.55.00', 'finum cup+stick', 1.18, 'Tea Accessories'),
('420.57.20', 'flip XS', 1.18, 'Flip Series'),
('420.59.20', 'flip 12er Tray', 1.18, 'Flip Series'),
('420.67.00', 'flip L braun', 1.18, 'Flip Series'),
('420.69.00', 'flip XL', 1.08, 'Flip Series'),
('420.72.12', 'flip L weiß, Tray', 1.18, 'Flip Series'),
('420.74.00', 'finum L 40er', 0.78, 'Finum Series'),
('420.84.00', 'Teacup Set', 2.70, 'Tea Sets'),
('420.88.00', 'finum TEACUP', 1.50, 'Tea Accessories'),
('420.90.00', 'One cup', 0.80, 'Tea Accessories'),
('420.94.00', 'One Cup Set', 2.70, 'Tea Sets'),
('420.94.36', 'finum tea Cup + Stick', 1.18, 'Tea Accessories'),
('420.94.50', 'One Cup Set Amazon', 2.70, 'Tea Sets'),
('420.95.00', 'Cold Brew', 2.40, 'Brewing'),
('425.30.00', 'topholder', 1.09, 'Accessories'),
('425.50.10', '4 Clips', 1.09, 'Accessories'),
('430.00.00', 'finum sticks', 0.86, 'Tea Accessories'),
('426.40.00', 'finum click', 1.09, 'Accessories'),
('424.35.00', 'Horeca System', 4.36, 'Horeca'),
('424.60.00', 'Tea Glass System, BLACK', 4.21, 'Glass Systems'),
('424.60.06', 'Tea Glass System, BLUE', 4.21, 'Glass Systems'),
('424.65.00', 'Hot Glas System 130ml', 3.91, 'Glass Systems'),
('424.65.01', 'Hot Glas solo 130ml', 2.32, 'Glass Systems'),
('424.66.01', 'Hot Glas solo 200ml', 2.46, 'Glass Systems'),
('424.67.00', 'Hot Glas System 200ml', 4.79, 'Glass Systems'),
('424.69.00', 'Bistro System', 5.00, 'Glass Systems'),
('424.74.00', 'Smart Brew 180ml', 5.08, 'Brewing'),
('424.84.00', 'Smart Brew 320ml', 5.67, 'Brewing'),
('427.00.00', 'Tea Warmer', 4.36, 'Accessories'),
('421.40.00', 'Floating M', 2.17, 'Brewing'),
('421.41.00', 'Floating L', 2.31, 'Brewing'),
('421.50.00', 'best M', 2.17, 'Brewing'),
('421.56.00', 'best M, blau', 2.17, 'Brewing'),
('421.08.10', 'Brewing Basket Set', 3.71, 'Brewing'),
('421.60.00', 'best L', 2.31, 'Brewing'),
('422.16.00', 'coffe sprinter', 4.35, 'Coffee'),
('422.60.00', 'coffe star #4', 2.60, 'Coffee'),
('423.10.00', 'Coffee filters #2', 0.77, 'Coffee Filters'),
('423.16.00', 'Coffee filters #4', 0.77, 'Coffee Filters'),
('440.10.10', 'LTT Transparent', 5.81, 'Special'),
('418.00.00', 'B&F Schwarz', 11.60, 'Special'),
('428.30.22', 'TC 0.8 EDS', 10.46, 'Tea Containers'),
('428.32.00', 'TC 0.8 Grün', 8.69, 'Tea Containers')
ON CONFLICT (article_number) DO UPDATE SET
  product_name = EXCLUDED.product_name,
  unit_price = EXCLUDED.unit_price,
  category = EXCLUDED.category,
  updated_at = now();