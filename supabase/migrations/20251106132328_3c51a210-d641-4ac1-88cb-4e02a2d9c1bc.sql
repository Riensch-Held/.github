-- Create webhook subscriptions table
CREATE TABLE public.bc_webhook_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subscription_id TEXT NOT NULL UNIQUE,
  entity_type TEXT NOT NULL,
  notification_url TEXT NOT NULL,
  resource TEXT NOT NULL,
  change_type TEXT NOT NULL,
  client_state TEXT,
  expiration_date_time TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create webhook logs table
CREATE TABLE public.bc_webhook_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subscription_id TEXT NOT NULL,
  change_type TEXT NOT NULL,
  resource TEXT NOT NULL,
  resource_data JSONB,
  client_state TEXT,
  received_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed BOOLEAN DEFAULT false,
  processed_at TIMESTAMP WITH TIME ZONE,
  sync_log_id UUID REFERENCES public.bc_sync_logs(id),
  error_message TEXT
);

-- Enable RLS
ALTER TABLE public.bc_webhook_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bc_webhook_logs ENABLE ROW LEVEL SECURITY;

-- Policies for webhook subscriptions
CREATE POLICY "Admins can manage webhook subscriptions"
  ON public.bc_webhook_subscriptions
  FOR ALL
  USING (has_role(auth.uid(), 'admin'));

-- Policies for webhook logs
CREATE POLICY "Admins can view webhook logs"
  ON public.bc_webhook_logs
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

-- Create indexes
CREATE INDEX idx_webhook_subscriptions_active ON public.bc_webhook_subscriptions(is_active);
CREATE INDEX idx_webhook_logs_subscription ON public.bc_webhook_logs(subscription_id);
CREATE INDEX idx_webhook_logs_processed ON public.bc_webhook_logs(processed);
CREATE INDEX idx_webhook_logs_received ON public.bc_webhook_logs(received_at DESC);

-- Create trigger for updated_at
CREATE TRIGGER update_bc_webhook_subscriptions_updated_at
  BEFORE UPDATE ON public.bc_webhook_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();