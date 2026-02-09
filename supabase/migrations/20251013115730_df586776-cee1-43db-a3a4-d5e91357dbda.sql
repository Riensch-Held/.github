-- Add auto-approval settings to profiles
ALTER TABLE public.profiles 
ADD COLUMN auto_approve_vacation BOOLEAN DEFAULT false,
ADD COLUMN auto_approve_expenses BOOLEAN DEFAULT false,
ADD COLUMN auto_approve_flextime BOOLEAN DEFAULT false;

-- Add comments for clarity
COMMENT ON COLUMN public.profiles.auto_approve_vacation IS 'Enable automatic approval for vacation requests from this employee';
COMMENT ON COLUMN public.profiles.auto_approve_expenses IS 'Enable automatic approval for travel expenses from this employee';
COMMENT ON COLUMN public.profiles.auto_approve_flextime IS 'Enable automatic approval for flextime records from this employee';