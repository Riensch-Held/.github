-- Add parcel_items column to sendcloud_shipments for storing product details
ALTER TABLE public.sendcloud_shipments 
ADD COLUMN IF NOT EXISTS parcel_items JSONB DEFAULT '[]'::jsonb;

-- Add index for faster queries on parcel_items
CREATE INDEX IF NOT EXISTS idx_sendcloud_shipments_parcel_items 
ON public.sendcloud_shipments USING GIN (parcel_items);