-- Add document text fields to eudr_products
ALTER TABLE eudr_products
ADD COLUMN IF NOT EXISTS document_text text,
ADD COLUMN IF NOT EXISTS certificate_text text,
ADD COLUMN IF NOT EXISTS eudr_compliance_note text DEFAULT 'Dieses Produkt erfüllt die Anforderungen der EU-Entwaldungsverordnung (EUDR 2023/1115)';

COMMENT ON COLUMN eudr_products.document_text IS 'Standard text for commercial documents (invoices, delivery notes, DESADV)';
COMMENT ON COLUMN eudr_products.certificate_text IS 'Text for certificates and specifications';
COMMENT ON COLUMN eudr_products.eudr_compliance_note IS 'Standard EUDR compliance note for documents';

-- Add document text fields to eudr_dds_statements
ALTER TABLE eudr_dds_statements
ADD COLUMN IF NOT EXISTS customs_field_code text DEFAULT 'C690',
ADD COLUMN IF NOT EXISTS document_footer_text text;

COMMENT ON COLUMN eudr_dds_statements.customs_field_code IS 'ATLAS system field code for customs declaration (default: C690)';
COMMENT ON COLUMN eudr_dds_statements.document_footer_text IS 'Footer text for commercial documents including DDS reference';

-- Update existing DDS statements with default footer text
UPDATE eudr_dds_statements
SET document_footer_text = 'EUDR-DDS-Referenznummer: ' || dds_reference_number || ' gilt für den Rohstoff Zellulose im Papier'
WHERE document_footer_text IS NULL;

-- Create view for document generation (combines lot, DDS, and product info)
CREATE OR REPLACE VIEW eudr_lot_document_info AS
SELECT 
  -- Lot information
  l.id as lot_id,
  l.lot_number,
  l.quantity_kg,
  l.purchase_date,
  l.supplier_name,
  l.supplier_country,
  l.delivery_number,
  l.purchase_order_number,
  l.goods_receipt_number,
  l.fsc_certificate_number,
  l.customs_cleared,
  l.paper_grade as lot_paper_grade,
  l.bc_external_batch_captured,
  l.status as lot_status,
  
  -- DDS information
  d.id as dds_id,
  d.dds_reference_number,
  d.verification_number,
  d.submission_date,
  d.total_quantity_kg as dds_total_quantity,
  d.remaining_quantity_kg as dds_remaining_quantity,
  d.harvest_country,
  d.species,
  d.operator_name,
  d.operator_address,
  d.first_processing_date,
  d.risk_class,
  d.customs_field_code,
  d.document_footer_text as dds_footer_text,
  d.paper_grade as dds_paper_grade,
  
  -- Product information
  p.id as product_id,
  p.article_number,
  p.description as product_description,
  p.hs_code,
  p.cn_code,
  p.taric_code,
  p.product_category,
  p.requires_external_batch,
  p.document_text as product_document_text,
  p.certificate_text as product_certificate_text,
  p.eudr_compliance_note,
  
  -- Combined document texts
  COALESCE(p.document_text, 'Produkt enthält ' || d.species || ' aus ' || d.harvest_country) as combined_document_text,
  
  -- Standard DDS reference block for documents
  E'EUDR-Sorgfaltserklärung:\n' ||
  'DDS-Referenznummer: ' || d.dds_reference_number || 
  CASE WHEN d.verification_number IS NOT NULL 
    THEN E'\nVerifizierungsnummer: ' || d.verification_number 
    ELSE '' 
  END ||
  E'\nHerkunft: ' || d.harvest_country || ' (' || d.species || ')' ||
  E'\nOperator: ' || d.operator_name ||
  CASE WHEN l.fsc_certificate_number IS NOT NULL
    THEN E'\nFSC-Zertifikat: ' || l.fsc_certificate_number
    ELSE ''
  END as dds_reference_block,
  
  -- ATLAS customs declaration text
  'Feld 44 (ATLAS): Code ' || COALESCE(d.customs_field_code, 'C690') || ' - DDS: ' || d.dds_reference_number as customs_declaration_text,
  
  -- DESADV specific text
  'EUDR-Compliance: DDS ' || d.dds_reference_number || ' - Charge: ' || l.lot_number as desadv_text,
  
  -- Timestamps
  l.created_at as lot_created_at,
  l.updated_at as lot_updated_at,
  d.created_at as dds_created_at
  
FROM eudr_lots l
INNER JOIN eudr_dds_statements d ON l.dds_id = d.id
INNER JOIN eudr_products p ON l.product_id = p.id
WHERE l.status = 'active';

COMMENT ON VIEW eudr_lot_document_info IS 'Combined view for BC document generation - includes lot, DDS, and product information with formatted text blocks for invoices, delivery notes, DESADV, and customs declarations';

-- Grant access to authenticated users with admin role
GRANT SELECT ON eudr_lot_document_info TO authenticated;