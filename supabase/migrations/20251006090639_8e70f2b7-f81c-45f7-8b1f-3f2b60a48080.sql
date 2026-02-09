-- Drop existing SELECT policies for sick_leave_records to replace with a more explicit policy
DROP POLICY IF EXISTS "Users can view their own sick leave records" ON public.sick_leave_records;
DROP POLICY IF EXISTS "Admins can view all sick leave records" ON public.sick_leave_records;

-- Create a single, comprehensive SELECT policy that explicitly denies cross-user access
-- This policy makes it crystal clear: you can ONLY view records if you own them OR you're an admin
CREATE POLICY "Explicit medical data protection: users view own records, admins view all"
ON public.sick_leave_records
FOR SELECT
TO authenticated
USING (
  -- User must either be the owner of the record OR have admin role
  -- This explicitly prevents any cross-user access attempts
  (auth.uid() = user_id) OR (public.has_role(auth.uid(), 'admin'::app_role))
);

-- Add a comment to document the strict access control for medical data
COMMENT ON POLICY "Explicit medical data protection: users view own records, admins view all" 
ON public.sick_leave_records IS 
'Protects sensitive medical information: users can only access their own sick leave records, administrators can access all records for approval/management purposes. Any attempt by a user to access another user''s medical data will be explicitly denied.';