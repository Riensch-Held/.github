-- Füge neue Felder zur travel_expenses Tabelle hinzu für Excel-kompatible Reisekostenabrechnung

ALTER TABLE public.travel_expenses
ADD COLUMN IF NOT EXISTS start_time time without time zone,
ADD COLUMN IF NOT EXISTS end_time time without time zone,
ADD COLUMN IF NOT EXISTS travel_purpose text,
ADD COLUMN IF NOT EXISTS travel_destination text,
ADD COLUMN IF NOT EXISTS meal_allowance numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS incidental_costs numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS tax_deductible_amount numeric DEFAULT 0;

COMMENT ON COLUMN public.travel_expenses.start_time IS 'Beginn der Reise (Uhrzeit)';
COMMENT ON COLUMN public.travel_expenses.end_time IS 'Ende der Reise (Uhrzeit)';
COMMENT ON COLUMN public.travel_expenses.travel_purpose IS 'Reiseanlass (z.B. Fa Recy Tech)';
COMMENT ON COLUMN public.travel_expenses.travel_destination IS 'Reiseziel/Übernachtungsort';
COMMENT ON COLUMN public.travel_expenses.meal_allowance IS 'Verpflegungspauschale in Euro';
COMMENT ON COLUMN public.travel_expenses.incidental_costs IS 'Nebenkosten in Euro';
COMMENT ON COLUMN public.travel_expenses.tax_deductible_amount IS 'Steuerpflichtiger Arbeitslohn in Euro';