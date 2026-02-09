-- Add comprehensive profile fields to support advanced user customization
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS username text UNIQUE,
ADD COLUMN IF NOT EXISTS bio text,
ADD COLUMN IF NOT EXISTS status text DEFAULT 'online' CHECK (status IN ('online', 'offline', 'invisible')),
ADD COLUMN IF NOT EXISTS theme_color text DEFAULT '#4F46E5',
ADD COLUMN IF NOT EXISTS cover_photo_url text,
ADD COLUMN IF NOT EXISTS notification_email boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notification_push boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS notification_sms boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS privacy_hide_profile boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS privacy_blocked_users jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS two_factor_enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS language text DEFAULT 'de',
ADD COLUMN IF NOT EXISTS region text DEFAULT 'EU',
ADD COLUMN IF NOT EXISTS accessibility_font_size integer DEFAULT 16,
ADD COLUMN IF NOT EXISTS accessibility_contrast integer DEFAULT 100,
ADD COLUMN IF NOT EXISTS accessibility_screen_reader boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS gamification_badges jsonb DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS gamification_progress integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS public_profile boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS custom_url text UNIQUE,
ADD COLUMN IF NOT EXISTS secondary_email text,
ADD COLUMN IF NOT EXISTS background_media_url text,
ADD COLUMN IF NOT EXISTS background_media_type text CHECK (background_media_type IN ('music', 'video', NULL)),
ADD COLUMN IF NOT EXISTS ai_suggestions_enabled boolean DEFAULT true;

-- Create user activity log table
CREATE TABLE IF NOT EXISTS public.user_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  activity_type text NOT NULL,
  activity_description text NOT NULL,
  ip_address text,
  device_info text,
  location text,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on activity log
ALTER TABLE public.user_activity_log ENABLE ROW LEVEL SECURITY;

-- RLS policies for activity log
CREATE POLICY "Users can view their own activity log"
  ON public.user_activity_log FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "System can insert activity log"
  ON public.user_activity_log FOR INSERT
  WITH CHECK (true);

-- Create user sessions table for security dashboard
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  device_name text,
  device_type text,
  browser text,
  os text,
  ip_address text,
  location text,
  is_current boolean DEFAULT false,
  last_active timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on sessions
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- RLS policies for sessions
CREATE POLICY "Users can view their own sessions"
  ON public.user_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own sessions"
  ON public.user_sessions FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "System can insert sessions"
  ON public.user_sessions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "System can update sessions"
  ON public.user_sessions FOR UPDATE
  USING (auth.uid() = user_id);

-- Create calendar events table
CREATE TABLE IF NOT EXISTS public.user_calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  event_date date NOT NULL,
  event_time time,
  event_type text DEFAULT 'personal' CHECK (event_type IN ('personal', 'birthday', 'work', 'reminder')),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on calendar events
ALTER TABLE public.user_calendar_events ENABLE ROW LEVEL SECURITY;

-- RLS policies for calendar events
CREATE POLICY "Users can manage their own calendar events"
  ON public.user_calendar_events FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_calendar_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for calendar events
DROP TRIGGER IF EXISTS update_user_calendar_events_updated_at ON public.user_calendar_events;
CREATE TRIGGER update_user_calendar_events_updated_at
  BEFORE UPDATE ON public.user_calendar_events
  FOR EACH ROW
  EXECUTE FUNCTION update_user_calendar_updated_at();

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_activity_log_user_id ON public.user_activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_user_activity_log_created_at ON public.user_activity_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_calendar_events_user_id ON public.user_calendar_events(user_id);
CREATE INDEX IF NOT EXISTS idx_user_calendar_events_date ON public.user_calendar_events(event_date);