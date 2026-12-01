-- Buku Keuangan Digital: multi-organization database
-- Run once in Supabase SQL Editor. Do not disable RLS.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('ketua','bendahara','sekretaris','anggota')),
  created_at timestamptz not null default now(),
  unique (organization_id,user_id)
);
create index if not exists memberships_user_idx on public.memberships(user_id);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text not null default '',
  start_date date,
  end_date date,
  status text not null default 'active' check (status in ('active','closed')),
  created_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index if not exists activities_org_idx on public.activities(organization_id);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  activity_id uuid references public.activities(id) on delete set null,
  budget_id uuid,
  type text not null check (type in ('income','expense')),
  date date not null,
  amount numeric(18,2) not null check (amount > 0),
  description text not null,
  category text not null default 'Lainnya',
  account_name text not null default 'Kas tunai',
  party text not null default '',
  note text not null default '',
  proof_path text,
  status text not null default 'pending' check (status in ('approved','pending','rejected')),
  created_by uuid not null default auth.uid() references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists transactions_org_date_idx on public.transactions(organization_id,date desc);
create index if not exists transactions_activity_idx on public.transactions(activity_id);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  amount numeric(18,2) not null check (amount > 0),
  due_date date,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists budgets_org_idx on public.budgets(organization_id);
alter table public.transactions drop constraint if exists transactions_budget_id_fkey;
alter table public.transactions add constraint transactions_budget_id_fkey foreign key (budget_id) references public.budgets(id) on delete set null;

create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('Masuk','Keluar')),
  letter_date date not null,
  letter_number text not null,
  party text not null,
  subject text not null,
  note text not null default '',
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id,kind,letter_number)
);
create index if not exists letters_org_date_idx on public.letters(organization_id,letter_date desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists audit_org_created_idx on public.audit_logs(organization_id,created_at desc);

create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.memberships m where m.organization_id=target_org and m.user_id=auth.uid()) $$;

create or replace function public.has_org_role(target_org uuid, allowed_roles text[])
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.memberships m where m.organization_id=target_org and m.user_id=auth.uid() and m.role=any(allowed_roles)) $$;

create or replace function public.create_organization(org_name text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare new_org uuid;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if length(trim(org_name)) < 2 or length(trim(org_name)) > 160 then raise exception 'Nama organisasi tidak valid'; end if;
  insert into public.organizations(name,created_by) values(trim(org_name),auth.uid()) returning id into new_org;
  insert into public.memberships(organization_id,user_id,role) values(new_org,auth.uid(),'ketua');
  return new_org;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
  insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.activities enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.letters enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles read self" on public.profiles for select to authenticated using (id=auth.uid());
create policy "profiles update self" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());

create policy "organizations read member" on public.organizations for select to authenticated using (public.is_org_member(id));
create policy "organizations update chair" on public.organizations for update to authenticated using (public.has_org_role(id,array['ketua'])) with check (public.has_org_role(id,array['ketua']));
create policy "memberships read org" on public.memberships for select to authenticated using (public.is_org_member(organization_id));
create policy "memberships chair manage" on public.memberships for all to authenticated using (public.has_org_role(organization_id,array['ketua'])) with check (public.has_org_role(organization_id,array['ketua']));

create policy "activities read org" on public.activities for select to authenticated using (public.is_org_member(organization_id));
create policy "activities finance write" on public.activities for all to authenticated using (public.has_org_role(organization_id,array['ketua','bendahara'])) with check (public.has_org_role(organization_id,array['ketua','bendahara']));

create policy "transactions read org" on public.transactions for select to authenticated using (public.is_org_member(organization_id));
create policy "transactions finance insert" on public.transactions for insert to authenticated with check (public.has_org_role(organization_id,array['bendahara']) and created_by=auth.uid());
create policy "transactions chair update" on public.transactions for update to authenticated using (public.has_org_role(organization_id,array['ketua'])) with check (public.has_org_role(organization_id,array['ketua']));
create policy "transactions finance delete" on public.transactions for delete to authenticated using (public.has_org_role(organization_id,array['ketua','bendahara']));

create policy "budgets read org" on public.budgets for select to authenticated using (public.is_org_member(organization_id));
create policy "budgets finance write" on public.budgets for all to authenticated using (public.has_org_role(organization_id,array['ketua','bendahara'])) with check (public.has_org_role(organization_id,array['ketua','bendahara']));

create policy "letters read org" on public.letters for select to authenticated using (public.is_org_member(organization_id));
create policy "letters secretary write" on public.letters for all to authenticated using (public.has_org_role(organization_id,array['ketua','sekretaris'])) with check (public.has_org_role(organization_id,array['ketua','sekretaris']));

create policy "audit read org" on public.audit_logs for select to authenticated using (public.is_org_member(organization_id));
create policy "audit insert org" on public.audit_logs for insert to authenticated with check (public.is_org_member(organization_id) and actor_id=auth.uid());

grant usage on schema public to authenticated;
grant select,update on public.profiles to authenticated;
grant select,update on public.organizations to authenticated;
grant select,insert,update,delete on public.memberships to authenticated;
grant select,insert,update,delete on public.activities to authenticated;
grant select,insert,update,delete on public.transactions to authenticated;
grant select,insert,update,delete on public.budgets to authenticated;
grant select,insert,update,delete on public.letters to authenticated;
grant select,insert on public.audit_logs to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid,text[]) to authenticated;
grant execute on function public.create_organization(text) to authenticated;

-- Storage bucket for receipt evidence. Create via Dashboard if not already present.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('org-evidence','org-evidence',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
create policy "evidence member read" on storage.objects for select to authenticated
using (bucket_id='org-evidence' and public.is_org_member(((storage.foldername(name))[1])::uuid));
create policy "evidence finance upload" on storage.objects for insert to authenticated
with check (bucket_id='org-evidence' and public.has_org_role(((storage.foldername(name))[1])::uuid,array['ketua','bendahara']));
create policy "evidence finance delete" on storage.objects for delete to authenticated
using (bucket_id='org-evidence' and public.has_org_role(((storage.foldername(name))[1])::uuid,array['ketua','bendahara']));
