-- Enable realtime for vacation_requests table
ALTER TABLE public.vacation_requests REPLICA IDENTITY FULL;

-- Add table to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.vacation_requests;