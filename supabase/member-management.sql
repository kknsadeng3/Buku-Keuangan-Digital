-- Buku Keuangan Digital: secure member management
-- Run this script in Supabase Dashboard > SQL Editor.
create or replace function public.list_org_members(p_org_id uuid)
returns table(full_name text, email text, member_role text)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not exists (
    select 1 from public.memberships m
    where m.organization_id = p_org_id
      and m.user_id = auth.uid()
      and m.role = 'ketua'
  ) then
    raise exception 'Hanya Ketua organisasi yang dapat melihat daftar pengguna.';
  end if;

  return query
  select coalesce(p.full_name, ''), u.email::text, m.role
  from public.memberships m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.organization_id = p_org_id
  order by case m.role when 'ketua' then 1 when 'bendahara' then 2 when 'sekretaris' then 3 else 4 end, u.email;
end;
$$;

create or replace function public.assign_org_member(p_org_id uuid, p_email text, p_role text)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare target_user_id uuid;
begin
  if not exists (
    select 1 from public.memberships m
    where m.organization_id = p_org_id
      and m.user_id = auth.uid()
      and m.role = 'ketua'
  ) then
    raise exception 'Hanya Ketua organisasi yang dapat mengatur peran.';
  end if;

  if p_role not in ('bendahara','sekretaris','anggota') then
    raise exception 'Peran tidak valid. Akun Ketua tidak dapat ditetapkan melalui formulir ini.';
  end if;

  if p_email is null or length(trim(p_email)) < 5 then
    raise exception 'Masukkan alamat email yang valid.';
  end if;

  select id into target_user_id
  from auth.users
  where lower(email) = lower(trim(p_email))
    and email_confirmed_at is not null
  limit 1;

  if target_user_id is null then
    raise exception 'Akun dengan email tersebut belum ditemukan atau email belum dikonfirmasi. Minta pengguna mendaftar dan memverifikasi email terlebih dahulu.';
  end if;

  insert into public.memberships(organization_id,user_id,role)
  values(p_org_id,target_user_id,p_role)
  on conflict (organization_id,user_id)
  do update set role = excluded.role;

  return 'Pengguna berhasil ditambahkan atau perannya diperbarui.';
end;
$$;

revoke all on function public.list_org_members(uuid) from public;
revoke all on function public.assign_org_member(uuid,text,text) from public;
grant execute on function public.list_org_members(uuid) to authenticated;
grant execute on function public.assign_org_member(uuid,text,text) to authenticated;
