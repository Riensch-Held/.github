-- Add unique constraint for article_number and unit_code combination
ALTER TABLE product_units 
ADD CONSTRAINT product_units_article_unit_unique 
UNIQUE (article_number, unit_code);