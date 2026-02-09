-- Add company management information to BC connection config
ALTER TABLE bc_connection_config
ADD COLUMN IF NOT EXISTS company_name TEXT DEFAULT 'Riensch&Held GmbH & Co. KG',
ADD COLUMN IF NOT EXISTS management_email TEXT DEFAULT 'e.justus@riensch.de';

-- Add Shopify folder configuration
ALTER TABLE bc_connection_config
ADD COLUMN IF NOT EXISTS shopify_folder_path TEXT DEFAULT 'Shopify Orders';

-- Update existing config with company info
UPDATE bc_connection_config
SET 
  company_name = 'Riensch&Held GmbH & Co. KG',
  management_email = 'e.justus@riensch.de',
  shopify_folder_path = 'Shopify Orders'
WHERE company_name IS NULL OR company_name = '';

-- Create document types for Shopify if they don't exist
INSERT INTO bc_document_types (
  document_category,
  naming_convention,
  target_folder_bc,
  upload_page,
  responsible,
  remarks
) VALUES 
  (
    'Shopify Bestellungen',
    'SHOPIFY_ORDER_{order_number}_{date}',
    'Shopify Orders',
    'BC Shopify Integration',
    'e.justus@riensch.de',
    'Automatische Synchronisation von Shopify Bestellungen nach Business Central'
  ),
  (
    'Shopify Kundendaten',
    'SHOPIFY_CUSTOMER_{customer_id}_{date}',
    'Shopify Customers',
    'BC Shopify Integration',
    'e.justus@riensch.de',
    'Kundendaten aus Shopify Stores'
  )
ON CONFLICT DO NOTHING;

-- Add company info index
CREATE INDEX IF NOT EXISTS idx_bc_config_company ON bc_connection_config(company_name, management_email);