-- Add assigned_to column to business_trips table
ALTER TABLE public.business_trips 
ADD COLUMN assigned_to UUID REFERENCES auth.users(id);

-- Create index for better performance
CREATE INDEX idx_business_trips_assigned_to ON public.business_trips(assigned_to);