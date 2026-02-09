-- Enable pgvector extension for semantic search
create extension if not exists vector;

-- Documents ingested for BC reporting (UStVA, P&L, balance sheet)
create table if not exists public.bc_report_documents (
  id uuid primary key default gen_random_uuid(),
  config_id uuid not null references public.bc_connection_config(id) on delete cascade,
  report_type text not null check (report_type in ('ustva', 'pnl', 'balance_sheet')),
  title text,
  source text,
  document_uri text,
  period_start date,
  period_end date,
  content text not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now(),
  created_by uuid references auth.users(id)
);

create index if not exists idx_bc_report_documents_config_type
  on public.bc_report_documents(config_id, report_type, period_start, period_end);

-- Embedding chunks for semantic retrieval
create table if not exists public.bc_report_embeddings (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.bc_report_documents(id) on delete cascade,
  config_id uuid not null references public.bc_connection_config(id) on delete cascade,
  report_type text not null check (report_type in ('ustva', 'pnl', 'balance_sheet')),
  chunk text not null,
  metadata jsonb default '{}'::jsonb,
  embedding vector(1536) not null,
  token_count integer,
  created_at timestamptz default now()
);

create index if not exists idx_bc_report_embeddings_config_type
  on public.bc_report_embeddings(config_id, report_type);

-- Vector index for nearest-neighbor search
create index if not exists idx_bc_report_embeddings_vector
  on public.bc_report_embeddings using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- Reporting cadence + historical depth configuration
create table if not exists public.bc_reporting_settings (
  id uuid primary key default gen_random_uuid(),
  config_id uuid not null references public.bc_connection_config(id) on delete cascade,
  report_type text not null check (report_type in ('ustva', 'pnl', 'balance_sheet')),
  cadence text not null default 'monthly',
  historical_months integer not null default 12,
  is_active boolean default true,
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (config_id, report_type)
);

create trigger update_bc_reporting_settings_updated_at
  before update on public.bc_reporting_settings
  for each row execute function public.handle_updated_at();

create index if not exists idx_bc_reporting_settings_active
  on public.bc_reporting_settings(config_id, report_type) where is_active = true;

-- RLS policies to restrict access to admins
alter table public.bc_report_documents enable row level security;
alter table public.bc_report_embeddings enable row level security;
alter table public.bc_reporting_settings enable row level security;

create policy "Admins can manage bc_report_documents"
  on public.bc_report_documents
  for all
  using (has_role(auth.uid(), 'admin'::app_role));

create policy "Admins can manage bc_report_embeddings"
  on public.bc_report_embeddings
  for all
  using (has_role(auth.uid(), 'admin'::app_role));

create policy "Admins can manage bc_reporting_settings"
  on public.bc_reporting_settings
  for all
  using (has_role(auth.uid(), 'admin'::app_role));

-- RPC helper for semantic retrieval
create or replace function public.match_bc_report_chunks(
  query_embedding vector(1536),
  match_count int default 8,
  filter_config uuid default null,
  filter_report_type text default null
)
returns table (
  id uuid,
  document_id uuid,
  config_id uuid,
  report_type text,
  chunk text,
  metadata jsonb,
  similarity double precision
) as $$
  select
    bre.id,
    bre.document_id,
    bre.config_id,
    bre.report_type,
    bre.chunk,
    bre.metadata,
    1 - (bre.embedding <=> query_embedding) as similarity
  from public.bc_report_embeddings bre
  where (filter_config is null or bre.config_id = filter_config)
    and (filter_report_type is null or bre.report_type = filter_report_type)
  order by bre.embedding <=> query_embedding
  limit match_count;
$$ language sql stable
security definer
set search_path = public;
