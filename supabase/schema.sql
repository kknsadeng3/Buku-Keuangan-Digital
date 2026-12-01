-- Buku Keuangan Digital: skema Supabase awal
-- Jalankan melalui Supabase SQL Editor. Buat organisasi dan profil sesuai panduan README.
create extension if not exists pgcrypto;
create table if not exists public.organizations (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 created_at timestamptz not null default now()
);
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 full_name text not null default '',
 role text not null default 'member' check (role in ('owner','chair','treasurer','secretary','member')),
 created_at timestamptz not null default now()
);
create table if not exists public.transactions (
 id uuid primary key,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 type text not null check (type in ('income','expense')),
 transaction_date date not null,
 description text not null,
 category text not null,
 account text not null default 'Kas tunai',
 party text not null default '',
 amount numeric(16,2) not null check (amount > 0),
 note text not null default '',
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.budgets (
 id uuid primary key,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 created_by uuid not null references auth.users(id),
 name text not null,
 amount numeric(16,2) not null check (amount > 0),
 due_date date,
 created_at timestamptz not null default now()
);
create table if not exists public.audit_logs (
 id bigint generated always as identity primary key,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 actor_id uuid references auth.users(id),
 action text not null,
 detail text not null default '',
 created_at timestamptz not null default now()
);
create or replace function public.current_org_id() returns uuid language sql stable security definer set search_path=public as $$ select organization_id from public.profiles where id=auth.uid() $$;
create or replace function public.current_role() returns text language sql stable security definer set search_path=public as $$ select role from public.profiles where id=auth.uid() $$;
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.audit_logs enable row level security;
drop policy if exists "org members read own org" on public.organizations;
create policy "org members read own org" on public.organizations for select using (id=public.current_org_id());
drop policy if exists "members read own profiles" on public.profiles;
create policy "members read own profiles" on public.profiles for select using (organization_id=public.current_org_id());
drop policy if exists "members read transactions" on public.transactions;
create policy "members read transactions" on public.transactions for select using (organization_id=public.current_org_id());
drop policy if exists "treasurer insert transactions" on public.transactions;
create policy "treasurer insert transactions" on public.transactions for insert with check (organization_id=public.current_org_id() and created_by=auth.uid() and public.current_role() in ('owner','treasurer'));
drop policy if exists "approvers update transactions" on public.transactions;
create policy "approvers update transactions" on public.transactions for update using (organization_id=public.current_org_id() and public.current_role() in ('owner','chair')) with check (organization_id=public.current_org_id());
drop policy if exists "treasurer delete transactions" on public.transactions;
create policy "treasurer delete transactions" on public.transactions for delete using (organization_id=public.current_org_id() and public.current_role() in ('owner','treasurer'));
drop policy if exists "members read budgets" on public.budgets;
create policy "members read budgets" on public.budgets for select using (organization_id=public.current_org_id());
drop policy if exists "treasurer manage budgets" on public.budgets;
create policy "treasurer manage budgets" on public.budgets for all using (organization_id=public.current_org_id() and public.current_role() in ('owner','treasurer')) with check (organization_id=public.current_org_id() and created_by=auth.uid() and public.current_role() in ('owner','treasurer'));
drop policy if exists "members read audit" on public.audit_logs;
create policy "members read audit" on public.audit_logs for select using (organization_id=public.current_org_id());
drop policy if exists "members add audit" on public.audit_logs;
create policy "members add audit" on public.audit_logs for insert with check (organization_id=public.current_org_id() and actor_id=auth.uid());
