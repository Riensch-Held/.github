-- Create function to update timestamps (if it doesn't exist)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create table for BC document type mappings
CREATE TABLE IF NOT EXISTS public.bc_document_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_category TEXT NOT NULL,
  naming_convention TEXT NOT NULL,
  target_folder_bc TEXT NOT NULL,
  upload_page TEXT NOT NULL,
  responsible TEXT NOT NULL,
  remarks TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for uploaded documents tracking
CREATE TABLE IF NOT EXISTS public.bc_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_type_id UUID NOT NULL REFERENCES public.bc_document_types(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  upload_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  bc_synced BOOLEAN NOT NULL DEFAULT false,
  bc_sync_date TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bc_document_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bc_documents ENABLE ROW LEVEL SECURITY;

-- Policies for bc_document_types (read for authenticated users, full access for admins)
CREATE POLICY "Users can view document types"
  ON public.bc_document_types
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage document types"
  ON public.bc_document_types
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );

-- Policies for bc_documents
CREATE POLICY "Users can view their own documents"
  ON public.bc_documents
  FOR SELECT
  USING (auth.uid() = uploaded_by);

CREATE POLICY "Admins can view all documents"
  ON public.bc_documents
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );

CREATE POLICY "Users can insert their own documents"
  ON public.bc_documents
  FOR INSERT
  WITH CHECK (auth.uid() = uploaded_by);

CREATE POLICY "Admins can manage all documents"
  ON public.bc_documents
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );

-- Create updated_at trigger for bc_document_types
CREATE TRIGGER update_bc_document_types_updated_at
  BEFORE UPDATE ON public.bc_document_types
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_bc_documents_type ON public.bc_documents(document_type_id);
CREATE INDEX idx_bc_documents_uploaded_by ON public.bc_documents(uploaded_by);
CREATE INDEX idx_bc_documents_synced ON public.bc_documents(bc_synced);
CREATE INDEX idx_bc_document_types_category ON public.bc_document_types(document_category);