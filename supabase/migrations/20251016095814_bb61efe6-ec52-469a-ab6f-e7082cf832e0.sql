-- Create BC modules table
CREATE TABLE public.bc_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_key TEXT NOT NULL UNIQUE,
  module_name TEXT NOT NULL,
  module_category TEXT NOT NULL,
  icon_name TEXT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create user BC access table
CREATE TABLE public.user_bc_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_key TEXT NOT NULL REFERENCES bc_modules(module_key) ON DELETE CASCADE,
  granted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  granted_by UUID REFERENCES auth.users(id),
  UNIQUE(user_id, module_key)
);

-- Enable RLS
ALTER TABLE public.bc_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_bc_access ENABLE ROW LEVEL SECURITY;

-- RLS Policies for bc_modules
CREATE POLICY "Anyone can view BC modules"
  ON public.bc_modules
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage BC modules"
  ON public.bc_modules
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- RLS Policies for user_bc_access
CREATE POLICY "Users can view their own BC access"
  ON public.user_bc_access
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all BC access"
  ON public.user_bc_access
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can manage BC access"
  ON public.user_bc_access
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- Insert default BC modules based on the screenshot
INSERT INTO public.bc_modules (module_key, module_name, module_category, icon_name, description) VALUES
  ('fibu_journals', 'Fibu Buch.-Blätter', 'Finanzen', 'BookOpen', 'Finanzielle Buchungsblätter'),
  ('chart_accounts', 'Kontenplan', 'Finanzen', 'List', 'Kontenplan und Sachkonten'),
  ('financial_reporting', 'Finanzberichterstellung', 'Finanzen', 'FileText', 'Erstellung von Finanzberichten'),
  ('gl_categories', 'Sachkontokategorien', 'Finanzen', 'FolderTree', 'Kategorien für Sachkonten'),
  ('payment_receipts', 'Zlg.-Eing. Buch.-Blätter', 'Finanzen', 'ArrowDownCircle', 'Zahlungseingangsbuchblätter'),
  ('payment_disbursements', 'Zlg.-Ausg. Buch.-Blätter', 'Finanzen', 'ArrowUpCircle', 'Zahlungsausgangsbuchblätter'),
  ('bank_accounts', 'Bankkonten', 'Verkauf', 'Building2', 'Verwaltung von Bankkonten'),
  ('payment_reconciliation', 'Zahlungsabsti...sbuch.-Blätter', 'Verkauf', 'CheckSquare', 'Zahlungsabstimmungsbuchblätter'),
  ('bank_statements', 'Bankkontosauszüge', 'Verkauf', 'FileSpreadsheet', 'Bankkontenauszüge'),
  ('direct_debits', 'Lastschriften', 'Verkauf', 'CreditCard', 'Lastschriftverwaltung'),
  ('vat_settlement', 'MwSt.-Abrechnung', 'Verkauf', 'Calculator', 'Mehrwertsteuerabrechnung'),
  ('currencies', 'Währungen', 'Verkauf', 'DollarSign', 'Währungsverwaltung'),
  ('employees', 'Mitarbeiter', 'Einkauf', 'Users', 'Mitarbeiterverwaltung');