-- Enhance product_units table to store GTIN and better BC integration
ALTER TABLE product_units
ADD COLUMN IF NOT EXISTS packaging_description text,
ADD COLUMN IF NOT EXISTS is_default_unit boolean DEFAULT false;

-- Create index for faster GTIN lookups
CREATE INDEX IF NOT EXISTS idx_product_units_gtin ON product_units(gtin);
CREATE INDEX IF NOT EXISTS idx_product_units_article_unit ON product_units(article_number, unit_code);

-- Add comments for clarity
COMMENT ON COLUMN product_units.gtin IS 'Global Trade Item Number (EAN/UPC)';
COMMENT ON COLUMN product_units.packaging_type IS 'Gebindeart - Type of packaging';
COMMENT ON COLUMN product_units.packaging_code IS 'Gebindecode - Packaging code';
COMMENT ON COLUMN product_units.packaging_description IS 'Human-readable packaging description';
COMMENT ON COLUMN product_units.is_default_unit IS 'Whether this is the default unit for the product';