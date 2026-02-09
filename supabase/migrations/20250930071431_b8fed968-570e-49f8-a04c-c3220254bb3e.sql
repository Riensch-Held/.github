-- Create enum for request types
CREATE TYPE public.request_type AS ENUM (
  'flexitime',
  'sick_leave',
  'doctor_visit',
  'business_trip'
);

-- Create flexitime_records table
CREATE TABLE public.flexitime_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  hours DECIMAL(5,2) NOT NULL,
  description TEXT,
  status public.vacation_status DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create sick_leave_records table
CREATE TABLE public.sick_leave_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  certificate_required BOOLEAN DEFAULT false,
  certificate_uploaded BOOLEAN DEFAULT false,
  reason TEXT,
  status public.vacation_status DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create doctor_visits table
CREATE TABLE public.doctor_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visit_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  reason TEXT,
  status public.vacation_status DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create business_trips table
CREATE TABLE public.business_trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  destination TEXT NOT NULL,
  purpose TEXT NOT NULL,
  estimated_cost DECIMAL(10,2),
  status public.vacation_status DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create travel_expenses table
CREATE TABLE public.travel_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  business_trip_id UUID REFERENCES public.business_trips(id) ON DELETE CASCADE,
  expense_date DATE NOT NULL,
  category TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  description TEXT,
  receipt_uploaded BOOLEAN DEFAULT false,
  status public.vacation_status DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.flexitime_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sick_leave_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_expenses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for flexitime_records
CREATE POLICY "Users can view their own flexitime records"
  ON public.flexitime_records FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own flexitime records"
  ON public.flexitime_records FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending flexitime records"
  ON public.flexitime_records FOR UPDATE
  USING (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admins can view all flexitime records"
  ON public.flexitime_records FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update flexitime records"
  ON public.flexitime_records FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for sick_leave_records
CREATE POLICY "Users can view their own sick leave records"
  ON public.sick_leave_records FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own sick leave records"
  ON public.sick_leave_records FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending sick leave records"
  ON public.sick_leave_records FOR UPDATE
  USING (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admins can view all sick leave records"
  ON public.sick_leave_records FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update sick leave records"
  ON public.sick_leave_records FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for doctor_visits
CREATE POLICY "Users can view their own doctor visits"
  ON public.doctor_visits FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own doctor visits"
  ON public.doctor_visits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending doctor visits"
  ON public.doctor_visits FOR UPDATE
  USING (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admins can view all doctor visits"
  ON public.doctor_visits FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update doctor visits"
  ON public.doctor_visits FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for business_trips
CREATE POLICY "Users can view their own business trips"
  ON public.business_trips FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own business trips"
  ON public.business_trips FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending business trips"
  ON public.business_trips FOR UPDATE
  USING (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admins can view all business trips"
  ON public.business_trips FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update business trips"
  ON public.business_trips FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- RLS Policies for travel_expenses
CREATE POLICY "Users can view their own travel expenses"
  ON public.travel_expenses FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own travel expenses"
  ON public.travel_expenses FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending travel expenses"
  ON public.travel_expenses FOR UPDATE
  USING (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admins can view all travel expenses"
  ON public.travel_expenses FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update travel expenses"
  ON public.travel_expenses FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- Triggers for updated_at
CREATE TRIGGER update_flexitime_records_updated_at
  BEFORE UPDATE ON public.flexitime_records
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_sick_leave_records_updated_at
  BEFORE UPDATE ON public.sick_leave_records
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_doctor_visits_updated_at
  BEFORE UPDATE ON public.doctor_visits
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_business_trips_updated_at
  BEFORE UPDATE ON public.business_trips
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_travel_expenses_updated_at
  BEFORE UPDATE ON public.travel_expenses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Add indexes for performance
CREATE INDEX idx_flexitime_records_user_id ON public.flexitime_records(user_id);
CREATE INDEX idx_flexitime_records_status ON public.flexitime_records(status);
CREATE INDEX idx_sick_leave_records_user_id ON public.sick_leave_records(user_id);
CREATE INDEX idx_sick_leave_records_status ON public.sick_leave_records(status);
CREATE INDEX idx_doctor_visits_user_id ON public.doctor_visits(user_id);
CREATE INDEX idx_doctor_visits_status ON public.doctor_visits(status);
CREATE INDEX idx_business_trips_user_id ON public.business_trips(user_id);
CREATE INDEX idx_business_trips_status ON public.business_trips(status);
CREATE INDEX idx_travel_expenses_user_id ON public.travel_expenses(user_id);
CREATE INDEX idx_travel_expenses_status ON public.travel_expenses(status);