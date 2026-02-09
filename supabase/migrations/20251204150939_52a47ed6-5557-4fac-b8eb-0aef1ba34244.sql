-- Create a view combining product_units and product_pricing_catalog for RAG access
CREATE OR REPLACE VIEW public.article_unit_full_info AS
SELECT 
  pu.id,
  pu.article_number,
  pu.unit_code,
  pu.gtin,
  pu.quantity_per_unit,
  pu.weight_g,
  pu.packaging_type,
  pu.packaging_code,
  pu.packaging_description,
  pu.is_default_unit,
  pu.is_active,
  pu.product_id,
  ppc.product_name,
  ppc.unit_price,
  ppc.category,
  ppc.description as product_description
FROM public.product_units pu
LEFT JOIN public.product_pricing_catalog ppc 
  ON pu.article_number = ppc.article_number;

-- Grant access to the view
GRANT SELECT ON public.article_unit_full_info TO authenticated;
GRANT SELECT ON public.article_unit_full_info TO service_role;