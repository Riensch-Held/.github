-- Create table to capture SendCloud invoice exports for subsidiaries
create table if not exists public.sendcloud_invoices (
  id uuid primary key default gen_random_uuid(),
  sendcloud_shipment_id text not null unique,
  order_number text,
  invoice_number text,
  invoice_date date,
  amount numeric,
  currency text,
  subsidiary_code text,
  subsidiary_email text,
  forward_status text default 'pending',
  forward_error text,
  metadata jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists sendcloud_invoices_order_number_idx on public.sendcloud_invoices(order_number);
