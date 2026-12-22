-- =====================================================================
-- Master Tax Service, LLC: website admin database (Supabase)
-- Run this ONCE in a NEW Supabase project: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again (it skips anything that already exists).
-- =====================================================================

-- ---------- 1. Admin accounts (sign-up requires approval) ----------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  full_name  text not null default '',
  approved   boolean not null default false,
  is_owner   boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- true when the signed-in user is an approved admin
create or replace function public.is_approved_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid() and approved);
$$;
revoke all on function public.is_approved_admin() from public;
grant execute on function public.is_approved_admin() to anon, authenticated;

-- every new sign-up gets a PENDING admin row
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.admins (user_id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (user_id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- users see their own row; approved admins see everyone
drop policy if exists admins_select on public.admins;
create policy admins_select on public.admins for select to authenticated
  using (user_id = auth.uid() or public.is_approved_admin());
-- approved admins can approve / revoke others, but never touch the owner or create owners
drop policy if exists admins_update on public.admins;
create policy admins_update on public.admins for update to authenticated
  using (public.is_approved_admin() and not is_owner and user_id <> auth.uid())
  with check (public.is_approved_admin() and not is_owner);
drop policy if exists admins_delete on public.admins;
create policy admins_delete on public.admins for delete to authenticated
  using (public.is_approved_admin() and not is_owner and user_id <> auth.uid());
-- (no insert policy: rows are created only by the sign-up trigger)

-- ---------- 2. Website content (office info, About Us, theme, tax figures) ----------
create table if not exists public.site_content (
  key        text primary key check (key in ('office', 'about', 'theme', 'tax_figures')),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.site_content enable row level security;
drop policy if exists content_public_read on public.site_content;
create policy content_public_read on public.site_content for select to anon, authenticated using (true);
drop policy if exists content_admin_insert on public.site_content;
create policy content_admin_insert on public.site_content for insert to authenticated with check (public.is_approved_admin());
drop policy if exists content_admin_update on public.site_content;
create policy content_admin_update on public.site_content for update to authenticated
  using (public.is_approved_admin()) with check (public.is_approved_admin());

-- ---------- 3. Tax law posts ----------
create table if not exists public.tax_posts (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 200),
  category     text not null default 'federal' check (category in ('federal', 'virginia', 'business', 'nonprofit')),
  tax_year     text not null default '',
  summary      text not null default '' check (char_length(summary) <= 600),
  body         text not null default '' check (char_length(body) <= 20000),
  published    boolean not null default false,
  published_on date not null default current_date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users(id) on delete set null
);
alter table public.tax_posts enable row level security;
drop policy if exists posts_read on public.tax_posts;
create policy posts_read on public.tax_posts for select to anon, authenticated
  using (published or public.is_approved_admin());
drop policy if exists posts_admin_insert on public.tax_posts;
create policy posts_admin_insert on public.tax_posts for insert to authenticated with check (public.is_approved_admin());
drop policy if exists posts_admin_update on public.tax_posts;
create policy posts_admin_update on public.tax_posts for update to authenticated
  using (public.is_approved_admin()) with check (public.is_approved_admin());
drop policy if exists posts_admin_delete on public.tax_posts;
create policy posts_admin_delete on public.tax_posts for delete to authenticated using (public.is_approved_admin());

-- ---------- 4. Change history (every edit and delete is kept, so mistakes can be undone) ----------
create table if not exists public.content_history (
  id         bigserial primary key,
  table_name text not null,
  record_key text not null,
  action     text not null,
  old_data   jsonb,
  changed_at timestamptz not null default now(),
  changed_by uuid
);
alter table public.content_history enable row level security;
drop policy if exists history_admin_read on public.content_history;
create policy history_admin_read on public.content_history for select to authenticated using (public.is_approved_admin());

create or replace function public.stamp_and_log()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    insert into public.content_history (table_name, record_key, action, old_data, changed_by)
    values (tg_table_name,
            coalesce(to_jsonb(old)->>'key', to_jsonb(old)->>'id'),
            lower(tg_op), to_jsonb(old), auth.uid());
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end; $$;
drop trigger if exists site_content_log on public.site_content;
create trigger site_content_log before insert or update or delete on public.site_content
  for each row execute function public.stamp_and_log();
drop trigger if exists tax_posts_log on public.tax_posts;
create trigger tax_posts_log before insert or update or delete on public.tax_posts
  for each row execute function public.stamp_and_log();

-- ---------- 5. Table permissions for the website's public key ----------
-- Supabase grants ALL (incl. TRUNCATE) on new public tables to anon/authenticated by default;
-- start from nothing and grant only what the website needs.
revoke all on public.admins, public.site_content, public.tax_posts, public.content_history from anon, authenticated;
revoke all on sequence public.content_history_id_seq from anon, authenticated;
-- trigger functions must never be callable through the API
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.stamp_and_log() from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.site_content, public.tax_posts to authenticated;
-- visitors (anon) get every column except updated_by (an admin's account id)
grant select (key, data, updated_at) on public.site_content to anon;
grant select (id, title, category, tax_year, summary, body, published, published_on, created_at, updated_at) on public.tax_posts to anon;
grant insert, update on public.site_content to authenticated;
grant insert, update, delete on public.tax_posts to authenticated;
grant select, delete on public.admins to authenticated;
-- admins may only flip the "approved" switch: never email, full_name, is_owner or user_id
grant update (approved) on public.admins to authenticated;
grant select on public.content_history to authenticated;

-- ---------- 6. Logo / image uploads (public bucket, admins only can upload) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-assets', 'site-assets', true, 2097152, array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'])
on conflict (id) do nothing;
-- (approved admins can list the bucket; Supabase Storage needs this for replace/delete. Visitors load files by public URL only.)
drop policy if exists site_assets_admin_select on storage.objects;
create policy site_assets_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'site-assets' and public.is_approved_admin());
drop policy if exists site_assets_admin_insert on storage.objects;
create policy site_assets_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'site-assets' and public.is_approved_admin());
drop policy if exists site_assets_admin_update on storage.objects;
create policy site_assets_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'site-assets' and public.is_approved_admin())
  with check (bucket_id = 'site-assets' and public.is_approved_admin());
drop policy if exists site_assets_admin_delete on storage.objects;
create policy site_assets_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-assets' and public.is_approved_admin());

-- ---------- 7. Starting content (copied from the current website) ----------
insert into public.site_content(key, data) values ('office', '{"business_name": "Master Tax Service, LLC", "street": "1020 Elden St, Suite 203", "city_state_zip": "Herndon, VA 20170", "phone_office": "703-657-0344", "phone_cell": "202-288-0771", "email": "info@imuleta.com", "hours": "", "hours_note": ""}'::jsonb) on conflict (key) do nothing;
insert into public.site_content(key, data) values ('about', '{"year_founded": "", "owner_name": "Ifnan Dewo, PhD", "owner_title": "CEO & Owner", "owner_bio": "", "credentials": ""}'::jsonb) on conflict (key) do nothing;
insert into public.site_content(key, data) values ('theme', '{"primary": "#0f2a44", "accent": "#047857", "background_alt": "#f7f5f0", "font_heading": "Source Serif 4", "font_body": "Inter", "logo_url": ""}'::jsonb) on conflict (key) do nothing;
insert into public.site_content(key, data) values ('tax_figures', '{"lastUpdated": "2026-12-21", "years": [{"label": "For tax year 2026", "sub": "Tax season 2027"}, {"label": "For tax year 2027", "sub": "Tax season 2028"}], "sections": [{"title": "Standard deduction", "rows": [["Single / Married filing separately", "$16,100", "$16,600"], ["Married filing jointly", "$32,200", "$33,200"], ["Head of household", "$24,150", "$24,925"], ["Senior deduction (age 65+, per person)", "$6,000", "$6,000"]]}, {"title": "Child Tax Credit", "rows": [["Maximum per child (under 17)", "$2,200", "$2,300"], ["Refundable portion (ACTC)", "$1,700", "$1,800"], ["Credit for other dependents", "$500", "$500"], ["Phase-out begins (MAGI)", "$200,000 / $400,000 joint", "$200,000 / $400,000 joint"]]}, {"title": "Earned Income Tax Credit (maximum)", "rows": [["No qualifying children", "$664", "Pending"], ["One qualifying child", "$4,427", "Pending"], ["Two qualifying children", "$7,316", "Pending"], ["Three or more children", "$8,231", "$8,496"]]}, {"title": "Education credits", "rows": [["American Opportunity Credit (per student)", "$2,500", "$2,500"], ["Lifetime Learning Credit (per return)", "$2,000", "$2,000"], ["Phase-out range (MAGI)", "$80,000–$90,000 / $160,000–$180,000 joint", "$80,000–$90,000 / $160,000–$180,000 joint"]]}, {"title": "Other figures", "rows": [["Adoption credit (maximum)", "$17,670", "$18,250"], ["Annual gift exclusion", "$19,000", "$20,000"], ["Estate tax exclusion", "$15,000,000", "$15,480,000"]]}, {"title": "Tax brackets: Single (taxable income)", "rows": [["10%", "Up to $12,400", "Up to $12,800"], ["12%", "Over $12,400", "Over $12,800"], ["22%", "Over $50,400", "Over $52,025"], ["24%", "Over $105,700", "Over $109,125"], ["32%", "Over $201,775", "Over $208,325"], ["35%", "Over $256,225", "Over $264,550"], ["37%", "Over $640,600", "Over $661,375"]]}, {"title": "Tax brackets: Married filing jointly (taxable income)", "rows": [["10%", "Up to $24,800", "Up to $25,600"], ["12%", "Over $24,800", "Over $25,600"], ["22%", "Over $100,800", "Over $104,050"], ["24%", "Over $211,400", "Over $218,250"], ["32%", "Over $403,550", "Over $416,650"], ["35%", "Over $512,450", "Over $529,100"], ["37%", "Over $768,700", "Over $793,650"]]}], "sources": [{"name": "IRS: tax year 2026 adjustments (IR-2025-103, Rev. Proc. 2025-32)", "url": "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill"}, {"name": "IRS: tax year 2027 adjustments (IR-2026-133, Rev. Proc. 2026-35)", "url": "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts"}]}'::jsonb) on conflict (key) do nothing;
-- =====================================================================
-- AFTER you sign up on the website's Admin page, run this ONE line
-- (with your email) to make yourself the approved OWNER:
--
--   update public.admins set approved = true, is_owner = true where email = 'YOUR-EMAIL@example.com';
-- =====================================================================
