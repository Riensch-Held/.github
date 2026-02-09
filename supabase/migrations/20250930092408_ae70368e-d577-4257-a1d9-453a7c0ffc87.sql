-- Funktion, die dem ersten Benutzer automatisch Admin-Rechte gibt
CREATE OR REPLACE FUNCTION public.grant_first_user_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_count INTEGER;
BEGIN
  -- Zähle die Anzahl der Benutzer in der profiles Tabelle
  SELECT COUNT(*) INTO user_count FROM public.profiles;
  
  -- Wenn dies der erste Benutzer ist, gebe Admin-Rechte
  IF user_count = 1 THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Trigger, der nach dem Einfügen eines Profils ausgeführt wird
DROP TRIGGER IF EXISTS on_profile_created_grant_first_admin ON public.profiles;
CREATE TRIGGER on_profile_created_grant_first_admin
  AFTER INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.grant_first_user_admin();