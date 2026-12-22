-- FARES OS database. Paste into Supabase > SQL Editor and run once. Safe to run again.
create table if not exists public.allowed_emails (email text primary key);
alter table public.allowed_emails enable row level security; -- no policies: nobody can read it from the app

create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.allowed_emails where lower(email) = lower(auth.jwt() ->> 'email'))
$$;

create table if not exists public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, kind text not null, data jsonb not null default '{}', t jsonb not null default '{}',
  u bigint not null, del boolean not null default false, srv timestamptz not null default clock_timestamp(),
  primary key (user_id, id));
create index if not exists items_srv on public.items (user_id, srv, id);
create table if not exists public.push_subs (
  endpoint text primary key, user_id uuid not null references auth.users on delete cascade, p256dh text not null, auth text not null, device text, created timestamptz default now());
create table if not exists public.reminders (
  user_id uuid not null references auth.users on delete cascade, key text not null, at timestamptz not null, title text not null, body text not null, url text not null, sent timestamptz,
  primary key (user_id, key));
create index if not exists reminders_due on public.reminders (at) where sent is null;

-- An older copy of a record never overwrites a newer one.
create or replace function public.items_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.u < old.u then return null; end if;
  new.srv := clock_timestamp(); return new;
end $$;
drop trigger if exists items_guard on public.items;
create trigger items_guard before insert or update on public.items for each row execute function public.items_guard();

do $$ declare n text; begin
  foreach n in array array['items','push_subs','reminders'] loop
    execute format('alter table public.%I enable row level security', n);
    execute format('drop policy if exists owner on public.%I', n);
    execute format('create policy owner on public.%I for all to authenticated using (user_id = (select auth.uid()) and (select public.is_owner())) with check (user_id = (select auth.uid()) and (select public.is_owner()))', n);
    execute format('revoke all on public.%I from anon', n);
    execute format('grant select, insert, update, delete on public.%I to authenticated', n);
  end loop;
end $$;
revoke all on public.allowed_emails from anon, authenticated;
-- The push function works with the service role.
grant all on public.items, public.push_subs, public.reminders to service_role;
