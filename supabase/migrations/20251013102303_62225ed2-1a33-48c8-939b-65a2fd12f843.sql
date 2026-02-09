-- Fix 1: Add database constraints for travel expense validation
-- This prevents negative amounts, extremely large values, and invalid data

ALTER TABLE travel_expenses 
ADD CONSTRAINT amount_positive CHECK (amount >= 0 AND amount <= 100000);

ALTER TABLE travel_expenses 
ADD CONSTRAINT meal_allowance_positive CHECK (meal_allowance >= 0 AND meal_allowance <= 1000);

ALTER TABLE travel_expenses 
ADD CONSTRAINT incidental_costs_positive CHECK (incidental_costs >= 0 AND incidental_costs <= 5000);

-- Fix 2: Add RLS policies for receipts storage bucket
-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Admins can view all receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can view own receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own receipts" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own receipts" ON storage.objects;

-- Create policies for receipt storage security
CREATE POLICY "Users can upload own receipts"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'receipts' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can view own receipts"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'receipts' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Admins can view all receipts"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'receipts' AND
  public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Users can update own receipts"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'receipts' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete own receipts"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'receipts' AND
  (storage.foldername(name))[1] = auth.uid()::text
);