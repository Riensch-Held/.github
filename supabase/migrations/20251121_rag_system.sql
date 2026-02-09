-- RAG System for Business Central Reports
-- Created: 2025-11-21

-- Enable pgvector extension for embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- Table for storing BC document embeddings
CREATE TABLE IF NOT EXISTS public.bc_document_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id TEXT NOT NULL,
  document_type TEXT NOT NULL CHECK (document_type IN ('report', 'invoice', 'order', 'inventory', 'journal_entry', 'purchase_order', 'sales_order')),
  document_title TEXT NOT NULL,
  document_content TEXT NOT NULL,
  document_metadata JSONB DEFAULT '{}'::jsonb,
  embedding vector(1536) NOT NULL,
  source_system TEXT NOT NULL DEFAULT 'bc' CHECK (source_system IN ('bc', 'import')),
  indexed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on embeddings table
ALTER TABLE public.bc_document_embeddings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view embeddings"
  ON public.bc_document_embeddings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage embeddings"
  ON public.bc_document_embeddings FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

-- Create vector similarity search index
CREATE INDEX IF NOT EXISTS idx_bc_document_embeddings_vector ON public.bc_document_embeddings
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Indexes for filtering
CREATE INDEX IF NOT EXISTS idx_bc_document_embeddings_type ON public.bc_document_embeddings(document_type);
CREATE INDEX IF NOT EXISTS idx_bc_document_embeddings_indexed_at ON public.bc_document_embeddings(indexed_at DESC);
CREATE INDEX IF NOT EXISTS idx_bc_document_embeddings_document_id ON public.bc_document_embeddings(document_id);

-- Table for RAG query history and performance
CREATE TABLE IF NOT EXISTS public.rag_query_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  query_text TEXT NOT NULL,
  query_type TEXT NOT NULL CHECK (query_type IN ('report_generation', 'document_search', 'analysis', 'insight')),
  embedding vector(1536),
  retrieved_documents JSONB DEFAULT '[]'::jsonb,
  response TEXT,
  confidence_score NUMERIC DEFAULT 0.0,
  response_time_ms INTEGER,
  helpful boolean,
  feedback_comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on query history
ALTER TABLE public.rag_query_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own query history"
  ON public.rag_query_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all query history"
  ON public.rag_query_history FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "System can insert query history"
  ON public.rag_query_history FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can update their feedback"
  ON public.rag_query_history FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Indexes for query history
CREATE INDEX IF NOT EXISTS idx_rag_query_history_user_id ON public.rag_query_history(user_id);
CREATE INDEX IF NOT EXISTS idx_rag_query_history_query_type ON public.rag_query_history(query_type);
CREATE INDEX IF NOT EXISTS idx_rag_query_history_created_at ON public.rag_query_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rag_query_history_helpful ON public.rag_query_history(helpful) WHERE helpful IS NOT NULL;

-- Table for automated report generation configuration
CREATE TABLE IF NOT EXISTS public.rag_report_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  report_type TEXT NOT NULL CHECK (report_type IN ('tax', 'financial', 'inventory', 'sales', 'purchase', 'custom')),
  description TEXT,
  bc_report_name TEXT NOT NULL,
  required_documents TEXT[] DEFAULT '{}'::text[],
  frequency TEXT DEFAULT 'monthly' CHECK (frequency IN ('daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'on_demand')),
  query_template TEXT NOT NULL,
  filters JSONB DEFAULT '{}'::jsonb,
  output_format TEXT DEFAULT 'json' CHECK (output_format IN ('json', 'pdf', 'csv', 'html')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on report templates
ALTER TABLE public.rag_report_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view templates"
  ON public.rag_report_templates FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admins can manage templates"
  ON public.rag_report_templates FOR ALL
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

-- Table for generated reports
CREATE TABLE IF NOT EXISTS public.rag_generated_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.rag_report_templates(id) ON DELETE RESTRICT,
  report_period_start DATE,
  report_period_end DATE,
  generated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'generating' CHECK (status IN ('generating', 'completed', 'failed', 'archived')),
  report_content JSONB DEFAULT '{}'::jsonb,
  file_url TEXT,
  file_format TEXT,
  file_size_bytes INTEGER,
  error_message TEXT,
  generation_time_ms INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on generated reports
ALTER TABLE public.rag_generated_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view reports"
  ON public.rag_generated_reports FOR SELECT
  TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "System can manage reports"
  ON public.rag_generated_reports FOR ALL
  WITH CHECK (true);

-- Indexes for generated reports
CREATE INDEX IF NOT EXISTS idx_rag_generated_reports_template_id ON public.rag_generated_reports(template_id);
CREATE INDEX IF NOT EXISTS idx_rag_generated_reports_status ON public.rag_generated_reports(status);
CREATE INDEX IF NOT EXISTS idx_rag_generated_reports_period ON public.rag_generated_reports(report_period_start, report_period_end);
CREATE INDEX IF NOT EXISTS idx_rag_generated_reports_created_at ON public.rag_generated_reports(created_at DESC);

-- Triggers
CREATE TRIGGER set_rag_report_templates_updated_at
  BEFORE UPDATE ON public.rag_report_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_rag_generated_reports_updated_at
  BEFORE UPDATE ON public.rag_generated_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Function to search embeddings by similarity
CREATE OR REPLACE FUNCTION public.search_bc_documents(
  p_query_embedding vector,
  p_match_count integer DEFAULT 10,
  p_match_threshold numeric DEFAULT 0.3
)
RETURNS TABLE (
  id UUID,
  document_id TEXT,
  document_type TEXT,
  document_title TEXT,
  document_content TEXT,
  similarity numeric
)
LANGUAGE plpgsql
STABLE
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    be.id,
    be.document_id,
    be.document_type,
    be.document_title,
    be.document_content,
    (1 - (be.embedding <=> p_query_embedding))::numeric as similarity
  FROM public.bc_document_embeddings be
  WHERE 1 - (be.embedding <=> p_query_embedding) > p_match_threshold
  ORDER BY be.embedding <=> p_query_embedding
  LIMIT p_match_count;
END;
$function$;

COMMENT ON TABLE public.bc_document_embeddings IS 'Vector embeddings of BC documents for RAG system semantic search';
COMMENT ON TABLE public.rag_query_history IS 'History of RAG queries and their results for analytics';
COMMENT ON TABLE public.rag_report_templates IS 'Templates for automated report generation';
COMMENT ON TABLE public.rag_generated_reports IS 'Archive of generated reports with metadata';
COMMENT ON FUNCTION public.search_bc_documents IS 'Performs semantic similarity search on BC document embeddings';
