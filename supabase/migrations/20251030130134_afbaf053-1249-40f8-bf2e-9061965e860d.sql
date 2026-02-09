-- Tabelle für Produkte aus Business Central
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bc_item_id text NOT NULL UNIQUE,
  article_number text NOT NULL,
  name text NOT NULL,
  description text,
  category text,
  type text,
  image_url text,
  features jsonb DEFAULT '[]'::jsonb,
  usage text,
  sizes jsonb DEFAULT '[]'::jsonb,
  base_unit_of_measure text,
  unit_price numeric(10,2),
  inventory_quantity numeric(10,2) DEFAULT 0,
  is_active boolean DEFAULT true,
  bc_last_modified timestamp with time zone,
  synced_at timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Index für schnelle Suche
CREATE INDEX idx_products_article_number ON public.products(article_number);
CREATE INDEX idx_products_category ON public.products(category);
CREATE INDEX idx_products_is_active ON public.products(is_active);

-- RLS aktivieren
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Policy: Jeder kann aktive Produkte sehen
CREATE POLICY "Anyone can view active products"
ON public.products
FOR SELECT
USING (is_active = true);

-- Policy: Admins können alle Produkte sehen
CREATE POLICY "Admins can view all products"
ON public.products
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Policy: Admins können Produkte verwalten
CREATE POLICY "Admins can manage products"
ON public.products
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger für updated_at
CREATE TRIGGER update_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();