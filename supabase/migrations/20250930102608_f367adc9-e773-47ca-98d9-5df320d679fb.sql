-- Remove the incorrect check constraint on department column
-- department should be free text (like "IT", "HR", "Vertrieb")
-- while department_type is restricted to 'administration' or 'production'
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_department_check;