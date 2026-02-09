-- Create company events and holidays table
CREATE TABLE public.company_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  event_date DATE NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('holiday', 'event', 'meeting')),
  department TEXT CHECK (department IN ('production', 'administration', 'all')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.company_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for company events
CREATE POLICY "Everyone can view company events"
  ON public.company_events FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage company events"
  ON public.company_events FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Update profiles to enforce department
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS department_type TEXT CHECK (department_type IN ('production', 'administration'));

-- Update existing profiles to set department_type based on department name
UPDATE public.profiles
SET department_type = CASE
  WHEN LOWER(department) LIKE '%produktion%' OR LOWER(department) LIKE '%production%' THEN 'production'
  WHEN LOWER(department) LIKE '%verwaltung%' OR LOWER(department) LIKE '%admin%' THEN 'administration'
  ELSE 'administration'
END
WHERE department_type IS NULL;

-- Add receipt storage columns to travel_expenses
ALTER TABLE public.travel_expenses
  ADD COLUMN IF NOT EXISTS receipt_url TEXT,
  ADD COLUMN IF NOT EXISTS receipt_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS vendor TEXT,
  ADD COLUMN IF NOT EXISTS scanned_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS approval_notes TEXT;

-- Create approval workflow table
CREATE TABLE public.expense_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID NOT NULL REFERENCES public.travel_expenses(id) ON DELETE CASCADE,
  approver_id UUID NOT NULL REFERENCES auth.users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'requires_info')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(expense_id, approver_id)
);

-- Enable RLS
ALTER TABLE public.expense_approvals ENABLE ROW LEVEL SECURITY;

-- RLS Policies for expense approvals
CREATE POLICY "Users can view their expense approvals"
  ON public.expense_approvals FOR SELECT
  USING (auth.uid() = approver_id OR EXISTS (
    SELECT 1 FROM public.travel_expenses 
    WHERE id = expense_id AND user_id = auth.uid()
  ));

CREATE POLICY "Admins can manage expense approvals"
  ON public.expense_approvals FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Create storage bucket for receipts
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'receipts',
  'receipts',
  false,
  5242880, -- 5MB
  ARRAY['image/jpeg', 'image/png', 'image/jpg', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for receipts
CREATE POLICY "Users can upload their own receipts"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'receipts' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can view their own receipts"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'receipts' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Admins can view all receipts"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'receipts' 
    AND public.has_role(auth.uid(), 'admin')
  );

-- Triggers
CREATE TRIGGER update_company_events_updated_at
  BEFORE UPDATE ON public.company_events
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_expense_approvals_updated_at
  BEFORE UPDATE ON public.expense_approvals
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Indexes
CREATE INDEX idx_company_events_date ON public.company_events(event_date);
CREATE INDEX idx_company_events_type ON public.company_events(event_type);
CREATE INDEX idx_company_events_department ON public.company_events(department);
CREATE INDEX idx_expense_approvals_expense_id ON public.expense_approvals(expense_id);
CREATE INDEX idx_expense_approvals_approver_id ON public.expense_approvals(approver_id);
CREATE INDEX idx_profiles_department_type ON public.profiles(department_type);
