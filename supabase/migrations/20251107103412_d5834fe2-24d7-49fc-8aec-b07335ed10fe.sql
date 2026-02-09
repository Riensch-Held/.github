-- Make product_id nullable in product_units table
-- This allows product units to exist independently and be matched later
ALTER TABLE product_units 
ALTER COLUMN product_id DROP NOT NULL;

-- Add index on article_number for faster lookups
CREATE INDEX IF NOT EXISTS idx_product_units_article_number 
ON product_units(article_number);

-- Add index on gtin for faster lookups
CREATE INDEX IF NOT EXISTS idx_product_units_gtin 
ON product_units(gtin);