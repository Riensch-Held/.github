-- Create database function for atomic lot creation with DDS consumption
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
  p_customs_clearance_date timestamptz DEFAULT NULL,
  p_paper_grade text DEFAULT NULL,
  p_delivery_number text DEFAULT NULL,
  p_purchase_order_number text DEFAULT NULL,
  p_goods_receipt_number text DEFAULT NULL,
  p_goods_receipt_date timestamptz DEFAULT NULL,
  p_bc_external_batch_captured boolean DEFAULT false,
  p_notes text DEFAULT NULL,
  p_created_by uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lot_id uuid;
  v_remaining numeric;
  v_dds_reference text;
  v_result jsonb;
BEGIN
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
  
  -- Create the lot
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
    created_by,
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
    COALESCE(p_created_by, auth.uid()),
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
    'Automatic consumption log from lot creation'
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
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.create_lot_with_dds_consumption TO authenticated;

-- Add comment for documentation
COMMENT ON FUNCTION public.create_lot_with_dds_consumption IS 
'Atomically creates a lot and decrements DDS quantity with row-level locking to prevent race conditions';