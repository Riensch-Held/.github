-- Fix SECURITY DEFINER function to prevent parameter injection
-- Drop existing function
DROP FUNCTION IF EXISTS public.create_lot_with_dds_consumption(text, uuid, uuid, numeric, text, text, date, text, date, boolean, timestamp with time zone, text, text, text, text, timestamp with time zone, boolean, text, uuid);

-- Recreate with secure parameter handling
CREATE OR REPLACE FUNCTION public.create_lot_with_dds_consumption(
  p_lot_number text,
  p_product_id uuid,
  p_dds_id uuid,
  p_quantity_kg numeric,
  p_supplier_name text,
  p_supplier_country text,
  p_purchase_date date,
  p_fsc_certificate_number text DEFAULT NULL,
  p_fsc_certificate_expiry date DEFAULT NULL,
  p_customs_cleared boolean DEFAULT false,
  p_customs_clearance_date timestamp with time zone DEFAULT NULL,
  p_paper_grade text DEFAULT NULL,
  p_delivery_number text DEFAULT NULL,
  p_purchase_order_number text DEFAULT NULL,
  p_goods_receipt_number text DEFAULT NULL,
  p_goods_receipt_date timestamp with time zone DEFAULT NULL,
  p_bc_external_batch_captured boolean DEFAULT false,
  p_notes text DEFAULT NULL
  -- REMOVED: p_created_by parameter to prevent injection
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_lot_id uuid;
  v_remaining numeric;
  v_dds_reference text;
  v_result jsonb;
  v_user_id uuid;
BEGIN
  -- CRITICAL: Force user authentication check
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: User must be authenticated';
  END IF;

  -- CRITICAL: Verify user has admin role
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = v_user_id AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Forbidden: Admin role required for DDS operations';
  END IF;

  -- Validate input parameters
  IF p_lot_number IS NULL OR trim(p_lot_number) = '' THEN
    RAISE EXCEPTION 'Lot number is required';
  END IF;
  
  IF p_product_id IS NULL THEN
    RAISE EXCEPTION 'Product ID is required';
  END IF;
  
  IF p_dds_id IS NULL THEN
    RAISE EXCEPTION 'DDS ID is required';
  END IF;
  
  IF p_quantity_kg IS NULL OR p_quantity_kg <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;
  
  IF p_quantity_kg > 1000000 THEN
    RAISE EXCEPTION 'Quantity exceeds maximum allowed (1,000,000 kg)';
  END IF;

  -- Lock the DDS row to prevent concurrent modifications
  SELECT remaining_quantity_kg, dds_reference_number 
  INTO v_remaining, v_dds_reference
  FROM eudr_dds_statements
  WHERE id = p_dds_id
  FOR UPDATE;
  
  -- Check if DDS exists
  IF NOT FOUND THEN
    RAISE EXCEPTION 'DDS statement not found: %', p_dds_id;
  END IF;
  
  -- Validate sufficient quantity available
  IF v_remaining < p_quantity_kg THEN
    RAISE EXCEPTION 'Insufficient quantity in DDS %. Available: % kg, Requested: % kg', 
      v_dds_reference, v_remaining, p_quantity_kg;
  END IF;
  
  -- Create the lot with FORCED created_by = auth.uid()
  INSERT INTO eudr_lots (
    lot_number,
    product_id,
    dds_id,
    quantity_kg,
    supplier_name,
    supplier_country,
    purchase_date,
    fsc_certificate_number,
    fsc_certificate_expiry,
    customs_cleared,
    customs_clearance_date,
    paper_grade,
    delivery_number,
    purchase_order_number,
    goods_receipt_number,
    goods_receipt_date,
    bc_external_batch_captured,
    bc_external_batch_date,
    notes,
    created_by,  -- ALWAYS auth.uid(), not user-supplied
    status
  ) VALUES (
    p_lot_number,
    p_product_id,
    p_dds_id,
    p_quantity_kg,
    p_supplier_name,
    p_supplier_country,
    p_purchase_date,
    p_fsc_certificate_number,
    p_fsc_certificate_expiry,
    p_customs_cleared,
    p_customs_clearance_date,
    p_paper_grade,
    p_delivery_number,
    p_purchase_order_number,
    p_goods_receipt_number,
    p_goods_receipt_date,
    p_bc_external_batch_captured,
    CASE WHEN p_bc_external_batch_captured THEN now() ELSE NULL END,
    p_notes,
    v_user_id,  -- FORCED to authenticated user
    'active'
  )
  RETURNING id INTO v_lot_id;
  
  -- Update DDS remaining quantity
  UPDATE eudr_dds_statements
  SET 
    remaining_quantity_kg = remaining_quantity_kg - p_quantity_kg,
    updated_at = now()
  WHERE id = p_dds_id;
  
  -- Log the consumption
  INSERT INTO eudr_consumption_log (
    dds_id,
    lot_id,
    quantity_consumed_kg,
    consumption_date,
    reference_document,
    notes
  ) VALUES (
    p_dds_id,
    v_lot_id,
    p_quantity_kg,
    now(),
    'Lot: ' || p_lot_number,
    'Automatic consumption log from lot creation by user ' || v_user_id::text
  );
  
  -- Return success with lot ID and updated DDS info
  v_result := jsonb_build_object(
    'success', true,
    'lot_id', v_lot_id,
    'dds_id', p_dds_id,
    'quantity_consumed', p_quantity_kg,
    'dds_remaining', v_remaining - p_quantity_kg
  );
  
  RETURN v_result;
  
EXCEPTION
  WHEN OTHERS THEN
    -- Return error information
    RETURN jsonb_build_object(
      'success', false,
      'error', SQLERRM,
      'error_detail', SQLSTATE
    );
END;
$function$;