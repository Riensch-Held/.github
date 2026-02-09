-- Fix SECURITY DEFINER view by recreating with SECURITY INVOKER
-- Fix product_id nullable issue in product_units table

-- Step 1: Fix the eudr_lot_document_info view to use SECURITY INVOKER
DROP VIEW IF EXISTS public.eudr_lot_document_info CASCADE;

CREATE OR REPLACE VIEW public.eudr_lot_document_info 
WITH (security_invoker=true) AS
SELECT 
  -- Lot Identifikation
  l.id as lot_id,
  l.lot_number,
  l.status as lot_status,
  l.quantity_kg,
  l.created_at as lot_created_at,
  l.updated_at as lot_updated_at,
  
  -- Lieferanten & Einkauf
  l.supplier_name,
  l.supplier_country,
  l.purchase_date,
  l.delivery_number,
  l.purchase_order_number,
  l.goods_receipt_number,
  l.goods_receipt_date,
  
  -- Zoll & Compliance
  l.customs_cleared,
  l.customs_clearance_date,
  
  -- BC Integration
  l.bc_external_batch_captured,
  l.bc_external_batch_date,
  
  -- FSC Zertifizierung
  l.fsc_certificate_number,
  l.fsc_certificate_expiry,
  
  -- Geodaten & DMS
  l.geodata_document_path,
  l.geodata_document_type,
  l.document_hash,
  l.dms_link,
  
  -- DDS Referenz
  d.id as dds_id,
  d.dds_reference_number,
  d.verification_number,
  d.submission_date,
  d.first_processing_date,
  d.total_quantity_kg as dds_total_quantity,
  d.remaining_quantity_kg as dds_remaining_quantity,
  d.status as dds_status,
  d.created_at as dds_created_at,
  
  -- DDS Herkunft & Risiko
  d.harvest_country,
  d.species,
  d.operator_name,
  d.operator_address,
  d.risk_class,
  
  -- Zollanmeldung Felder
  d.customs_field_code,
  d.paper_grade as dds_paper_grade,
  d.document_footer_text as dds_footer_text,
  d.reference_year,
  d.reference_month,
  
  -- Produkt Details
  p.id as product_id,
  p.article_number,
  p.description as product_description,
  
  -- Zolltarifierung (vollständig)
  p.hs_code,
  p.cn_code,
  p.taric_code,
  p.national_code,
  
  -- EUDR Produkt-Flags
  p.is_ex_position,
  p.requires_y129,
  p.requires_external_batch,
  p.external_batch_number,
  
  -- Produktkategorie
  p.product_category,
  p.paper_grade as lot_paper_grade,
  
  -- Dokumenttexte
  p.document_text as product_document_text,
  p.certificate_text as product_certificate_text,
  p.eudr_compliance_note,
  
  -- Kombinierte Textblöcke für BC-Reports
  CONCAT(
    'EUDR-Konformität: ', COALESCE(p.eudr_compliance_note, 'Dieses Produkt erfüllt die Anforderungen der EU-Entwaldungsverordnung (EUDR 2023/1115)'),
    E'\n\n',
    'DDS-Referenznummer: ', d.dds_reference_number,
    CASE WHEN d.verification_number IS NOT NULL THEN CONCAT(E'\n', 'Verification No.: ', d.verification_number) ELSE '' END,
    E'\n',
    'Herkunft: ', d.species, ' aus ', d.harvest_country,
    CASE WHEN d.risk_class IS NOT NULL THEN CONCAT(E'\n', 'Risikoklasse: ', d.risk_class) ELSE '' END,
    CASE WHEN l.fsc_certificate_number IS NOT NULL THEN CONCAT(E'\n', 'FSC-Zertifikat: ', l.fsc_certificate_number) ELSE '' END
  ) as combined_document_text,
  
  -- DDS Referenz Block für Lieferscheine/Rechnungen
  CONCAT(
    '═══════════════════════════════════════', E'\n',
    'EUDR-Sorgfaltserklärung (DDS)', E'\n',
    '═══════════════════════════════════════', E'\n',
    'DDS-Referenz: ', d.dds_reference_number, E'\n',
    CASE WHEN d.verification_number IS NOT NULL THEN CONCAT('Verification: ', d.verification_number, E'\n') ELSE '' END,
    'Herkunft: ', d.species, ' | ', d.harvest_country, E'\n',
    'First Processing: ', TO_CHAR(d.first_processing_date, 'DD.MM.YYYY'), E'\n',
    CASE WHEN d.risk_class IS NOT NULL THEN CONCAT('Risikoklasse: ', d.risk_class, E'\n') ELSE '' END,
    CASE WHEN l.fsc_certificate_number IS NOT NULL THEN CONCAT('FSC: ', l.fsc_certificate_number, E'\n') ELSE '' END,
    '═══════════════════════════════════════'
  ) as dds_reference_block,
  
  -- Zollanmeldung Text (ATLAS Feld 44)
  CONCAT(
    d.customs_field_code, ':', d.dds_reference_number,
    CASE WHEN p.requires_y129 AND NOT p.is_ex_position THEN ' Y129:Exempt' ELSE '' END
  ) as customs_declaration_text,
  
  -- DESADV Text (EDI-Lieferavis)
  CONCAT(
    'EUDR-DDS:', d.dds_reference_number,
    '|Species:', d.species,
    '|Origin:', d.harvest_country,
    CASE WHEN l.fsc_certificate_number IS NOT NULL THEN CONCAT('|FSC:', l.fsc_certificate_number) ELSE '' END,
    CASE WHEN p.requires_y129 THEN '|Y129' ELSE '' END
  ) as desadv_text

FROM public.eudr_lots l
INNER JOIN public.eudr_dds_statements d ON l.dds_id = d.id
INNER JOIN public.eudr_products p ON l.product_id = p.id;

GRANT SELECT ON public.eudr_lot_document_info TO authenticated;

COMMENT ON VIEW public.eudr_lot_document_info IS 'EUDR-Dokumenten-View mit SECURITY INVOKER - nutzt RLS-Policies der zugrundeliegenden Tabellen für sichere Zugriffskontrolle';

-- Step 2: Clean up orphaned product_units and make product_id NOT NULL
-- First, delete any orphaned records
DELETE FROM public.product_units WHERE product_id IS NULL;

-- Now make product_id NOT NULL
ALTER TABLE public.product_units 
ALTER COLUMN product_id SET NOT NULL;