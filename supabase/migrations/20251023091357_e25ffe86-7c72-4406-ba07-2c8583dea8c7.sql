-- Add paper_grade field to eudr_products for categorizing paper types
ALTER TABLE public.eudr_products 
ADD COLUMN IF NOT EXISTS paper_grade text;

-- Add external_batch_number field to eudr_products for BC integration
ALTER TABLE public.eudr_products 
ADD COLUMN IF NOT EXISTS external_batch_number text;

-- Add requires_external_batch flag to eudr_products
ALTER TABLE public.eudr_products 
ADD COLUMN IF NOT EXISTS requires_external_batch boolean DEFAULT false;

-- Add paper_grade field to eudr_lots for tracking which grade each lot belongs to
ALTER TABLE public.eudr_lots 
ADD COLUMN IF NOT EXISTS paper_grade text;

-- Add delivery_number to eudr_lots for tracking delivery-specific reference numbers
ALTER TABLE public.eudr_lots 
ADD COLUMN IF NOT EXISTS delivery_number text;

-- Add year field to eudr_dds_statements for structured reference numbering
ALTER TABLE public.eudr_dds_statements 
ADD COLUMN IF NOT EXISTS reference_year integer;

-- Add month field to eudr_dds_statements for structured reference numbering
ALTER TABLE public.eudr_dds_statements 
ADD COLUMN IF NOT EXISTS reference_month integer;

-- Add paper_grade field to eudr_dds_statements to link DDS to specific paper grades
ALTER TABLE public.eudr_dds_statements 
ADD COLUMN IF NOT EXISTS paper_grade text;

-- Create index for faster lookups by paper grade
CREATE INDEX IF NOT EXISTS idx_eudr_products_paper_grade ON public.eudr_products(paper_grade);
CREATE INDEX IF NOT EXISTS idx_eudr_lots_paper_grade ON public.eudr_lots(paper_grade);
CREATE INDEX IF NOT EXISTS idx_eudr_dds_statements_paper_grade ON public.eudr_dds_statements(paper_grade);

-- Create index for DDS reference year/month lookups
CREATE INDEX IF NOT EXISTS idx_eudr_dds_statements_year_month ON public.eudr_dds_statements(reference_year, reference_month);