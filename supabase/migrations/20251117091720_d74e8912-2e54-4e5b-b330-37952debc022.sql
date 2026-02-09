-- Update Shopify store configuration to match the correct store URL
-- The user mentioned https://admin.shopify.com/store/finum/ which indicates the permanent domain should be finum.myshopify.com

UPDATE shopify_stores 
SET permanent_domain = 'finum.myshopify.com',
    updated_at = now()
WHERE store_name = 'Finum Shop Europe';

-- Ensure BC connection is configured for Riensch&Held
UPDATE bc_connection_config
SET company_name = 'Riensch&Held GmbH & Co. KG',
    management_email = 'e.justus@riensch.de',
    shopify_folder_path = 'Shopify Orders',
    updated_at = now()
WHERE is_active = true;