-- Add assigned_to column to vacation_requests to track which admin should review
ALTER TABLE public.vacation_requests 
ADD COLUMN assigned_to uuid REFERENCES auth.users(id);

-- Add index for better query performance
CREATE INDEX idx_vacation_requests_assigned_to ON public.vacation_requests(assigned_to);