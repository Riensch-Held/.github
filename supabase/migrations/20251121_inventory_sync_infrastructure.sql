-- Enhanced Inventory Synchronization Infrastructure
-- Created: 2025-11-21

-- Create inventory_sync_status table for tracking bidirectional syncs
CREATE TABLE IF NOT EXISTS public.inventory_sync_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  article_number TEXT NOT NULL,
  bc_quantity INTEGER DEFAULT 0,
  shopify_quantity INTEGER DEFAULT 0,
  supabase_quantity INTEGER DEFAULT 0,
  source_of_truth TEXT NOT NULL DEFAULT 'bc' CHECK (source_of_truth IN ('bc', 'shopify', 'hybrid')),
  last_bc_sync TIMESTAMP WITH TIME ZONE,
  last_shopify_sync TIMESTAMP WITH TIME ZONE,
  last_conflict TIMESTAMP WITH TIME ZONE,
  conflict_resolution_method TEXT DEFAULT 'source_of_truth' CHECK (conflict_resolution_method IN ('source_of_truth', 'max_available', 'weighted_average')),
  sync_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(product_id, article_number)
);

-- Create inventory_sync_events table for detailed audit trail
CREATE TABLE IF NOT EXISTS public.inventory_sync_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_id TEXT NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  article_number TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('sync_started', 'bc_read', 'shopify_read', 'conflict_detected', 'conflict_resolved', 'bc_updated', 'shopify_updated', 'sync_completed', 'sync_failed')),
  source_system TEXT NOT NULL CHECK (source_system IN ('bc', 'shopify', 'supabase', 'system')),
  data_before JSONB,
  data_after JSONB,
  conflict_reason TEXT,
  resolution_action TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on new tables
ALTER TABLE public.inventory_sync_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_sync_events ENABLE ROW LEVEL SECURITY;

-- RLS Policies for inventory_sync_status
CREATE POLICY "Admins can manage inventory sync status"
  ON public.inventory_sync_status FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "Authenticated users can view inventory status"
  ON public.inventory_sync_status FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policies for inventory_sync_events
CREATE POLICY "Admins can view inventory sync events"
  ON public.inventory_sync_events FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "System can insert inventory events"
  ON public.inventory_sync_events FOR INSERT
  WITH CHECK (true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_inventory_sync_status_product_id ON public.inventory_sync_status(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_status_article_number ON public.inventory_sync_status(article_number);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_status_sync_enabled ON public.inventory_sync_status(sync_enabled);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_events_sync_id ON public.inventory_sync_events(sync_id);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_events_article_number ON public.inventory_sync_events(article_number);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_events_created_at ON public.inventory_sync_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_events_event_type ON public.inventory_sync_events(event_type);

-- Triggers
CREATE TRIGGER set_inventory_sync_status_updated_at
  BEFORE UPDATE ON public.inventory_sync_status
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Log table for tracking which products/stores need sync
CREATE TABLE IF NOT EXISTS public.inventory_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  article_number TEXT NOT NULL,
  store_id UUID REFERENCES public.shopify_stores(id) ON DELETE CASCADE,
  priority INTEGER DEFAULT 0 CHECK (priority >= 0 AND priority <= 10),
  sync_direction TEXT NOT NULL CHECK (sync_direction IN ('bc_to_shopify', 'shopify_to_bc', 'bidirectional')),
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  last_attempt_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'skipped')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on queue
ALTER TABLE public.inventory_sync_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "System can manage inventory sync queue"
  ON public.inventory_sync_queue FOR ALL
  WITH CHECK (true);

-- Index for efficient queue processing
CREATE INDEX IF NOT EXISTS idx_inventory_sync_queue_status ON public.inventory_sync_queue(status);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_queue_priority ON public.inventory_sync_queue(priority DESC, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_inventory_sync_queue_article ON public.inventory_sync_queue(article_number);

COMMENT ON TABLE public.inventory_sync_status IS 'Tracks current inventory levels across all systems (BC, Shopify, Supabase)';
COMMENT ON TABLE public.inventory_sync_events IS 'Audit trail for all inventory synchronization events and conflicts';
COMMENT ON TABLE public.inventory_sync_queue IS 'Priority queue for inventory sync jobs';
