-- Create table for storing generated invoices
CREATE TABLE public.subsidiary_invoices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  subsidiary_code TEXT NOT NULL,
  subsidiary_name TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_orders INTEGER NOT NULL DEFAULT 0,
  gross_revenue NUMERIC NOT NULL DEFAULT 0,
  platform_fees NUMERIC NOT NULL DEFAULT 0,
  net_amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'draft',
  invoice_data JSONB,
  pdf_path TEXT,
  sent_at TIMESTAMP WITH TIME ZONE,
  sent_to TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.subsidiary_invoices ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Admins can manage subsidiary invoices"
ON public.subsidiary_invoices
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for faster queries
CREATE INDEX idx_subsidiary_invoices_period ON public.subsidiary_invoices(subsidiary_code, period_start, period_end);
CREATE INDEX idx_subsidiary_invoices_status ON public.subsidiary_invoices(status);

-- Trigger for updated_at
CREATE TRIGGER update_subsidiary_invoices_updated_at
BEFORE UPDATE ON public.subsidiary_invoices
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();