-- Create storage bucket for EUDR certificates and geodata documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'eudr-certificates',
  'eudr-certificates',
  false,
  10485760, -- 10MB limit
  ARRAY['application/pdf', 'application/xml', 'text/xml']
)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for eudr-certificates bucket
CREATE POLICY "Admins can view all EUDR certificates"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'eudr-certificates' AND
  has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can upload EUDR certificates"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'eudr-certificates' AND
  has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can update EUDR certificates"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'eudr-certificates' AND
  has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Admins can delete EUDR certificates"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'eudr-certificates' AND
  has_role(auth.uid(), 'admin'::app_role)
);

-- Add purchase order tracking fields to eudr_lots
ALTER TABLE public.eudr_lots
ADD COLUMN IF NOT EXISTS purchase_order_number text,
ADD COLUMN IF NOT EXISTS goods_receipt_date timestamp with time zone,
ADD COLUMN IF NOT EXISTS goods_receipt_number text,
ADD COLUMN IF NOT EXISTS bc_external_batch_captured boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS bc_external_batch_date timestamp with time zone;

-- Add geodata document storage tracking to eudr_lots
ALTER TABLE public.eudr_lots
ADD COLUMN IF NOT EXISTS geodata_document_path text,
ADD COLUMN IF NOT EXISTS geodata_document_type text,
ADD COLUMN IF NOT EXISTS geodata_uploaded_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS geodata_uploaded_by uuid REFERENCES auth.users(id);

-- Create index for purchase order lookups
CREATE INDEX IF NOT EXISTS idx_eudr_lots_purchase_order ON public.eudr_lots(purchase_order_number);

-- Create index for goods receipt lookups
CREATE INDEX IF NOT EXISTS idx_eudr_lots_goods_receipt ON public.eudr_lots(goods_receipt_number);

COMMENT ON COLUMN public.eudr_lots.purchase_order_number IS 'Purchase order number from Business Central';
COMMENT ON COLUMN public.eudr_lots.goods_receipt_date IS 'Date when goods were received';
COMMENT ON COLUMN public.eudr_lots.goods_receipt_number IS 'Goods receipt document number from BC';
COMMENT ON COLUMN public.eudr_lots.bc_external_batch_captured IS 'Whether external batch number has been captured in BC';
COMMENT ON COLUMN public.eudr_lots.bc_external_batch_date IS 'When the external batch number was captured in BC';
COMMENT ON COLUMN public.eudr_lots.geodata_document_path IS 'Storage path for geodata PDF/XML document';
COMMENT ON COLUMN public.eudr_lots.geodata_document_type IS 'Type of geodata document (pdf or xml)';
COMMENT ON COLUMN public.eudr_lots.geodata_uploaded_at IS 'When the geodata document was uploaded';
COMMENT ON COLUMN public.eudr_lots.geodata_uploaded_by IS 'User who uploaded the geodata document';