-- Add C717 reference field to eudr_lots table for customs declaration
ALTER TABLE eudr_lots 
ADD COLUMN IF NOT EXISTS c717_reference text;

COMMENT ON COLUMN eudr_lots.c717_reference IS 'TRACES DDS reference number (C717) for customs declaration';

-- Add index for C717 reference lookups
CREATE INDEX IF NOT EXISTS idx_eudr_lots_c717_reference 
ON eudr_lots(c717_reference) 
WHERE c717_reference IS NOT NULL;