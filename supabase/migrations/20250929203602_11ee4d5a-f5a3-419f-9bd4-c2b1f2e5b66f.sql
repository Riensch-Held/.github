-- Create profiles table for user information
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('administration', 'production')),
  personnel_number TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT personnel_number_for_production CHECK (
    department != 'production' OR personnel_number IS NOT NULL
  )
);

-- Enable Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Policies: Users can view all profiles
CREATE POLICY "Profiles are viewable by everyone"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Policies: Users can update their own profile
CREATE POLICY "Users can update their own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id);

-- Policies: Users can insert their own profile
CREATE POLICY "Users can insert their own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Create vacation_stats table
CREATE TABLE public.vacation_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  total_vacation_days INTEGER NOT NULL DEFAULT 30,
  used_vacation_days INTEGER NOT NULL DEFAULT 0,
  worked_days INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.vacation_stats ENABLE ROW LEVEL SECURITY;

-- Policies: Users can view their own vacation stats
CREATE POLICY "Users can view their own vacation stats"
  ON public.vacation_stats
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policies: Users can update their own vacation stats
CREATE POLICY "Users can update their own vacation stats"
  ON public.vacation_stats
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Policies: Users can insert their own vacation stats
CREATE POLICY "Users can insert their own vacation stats"
  ON public.vacation_stats
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Trigger for profiles
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Trigger for vacation_stats
CREATE TRIGGER update_vacation_stats_updated_at
  BEFORE UPDATE ON public.vacation_stats
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Function to create profile and vacation stats on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.vacation_stats (user_id)
  VALUES (NEW.id);
  RETURN NEW;
END;
$$;

-- Trigger to create vacation stats on user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();