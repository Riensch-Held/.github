-- Security Enhancement: Add authorization checks to assign_admin_role function
-- This prevents unauthorized role escalation and self-promotion

CREATE OR REPLACE FUNCTION public.assign_admin_role(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is authenticated
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Must be authenticated';
  END IF;

  -- Verify caller has admin role
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Unauthorized: Only admins can assign roles';
  END IF;
  
  -- Prevent self-promotion (optional security measure)
  IF _user_id = auth.uid() THEN
    RAISE EXCEPTION 'Forbidden: Cannot modify your own roles';
  END IF;
  
  -- Check if role already exists
  IF EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = _user_id AND role = 'admin'
  ) THEN
    -- Role already exists, no action needed
    RETURN;
  END IF;
  
  -- Assign admin role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'admin');
  
END;
$$;

-- Drop and recreate grant_first_user_admin with proper locking and CASCADE
DROP FUNCTION IF EXISTS public.grant_first_user_admin() CASCADE;

CREATE FUNCTION public.grant_first_user_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  first_user_id uuid;
BEGIN
  -- Use SELECT FOR UPDATE to lock and prevent race conditions
  SELECT id INTO first_user_id
  FROM auth.users
  ORDER BY created_at ASC
  LIMIT 1
  FOR UPDATE;
  
  -- Check if admin role already exists
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles WHERE role = 'admin'
  ) THEN
    -- Grant admin to first user
    INSERT INTO public.user_roles (user_id, role)
    VALUES (first_user_id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Recreate the trigger that was dropped
CREATE TRIGGER on_profile_created_grant_first_admin
AFTER INSERT ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.grant_first_user_admin();