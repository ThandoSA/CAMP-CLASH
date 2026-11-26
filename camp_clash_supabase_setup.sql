-- CAMP CLASH — Supabase database setup
-- Target: a NEW Supabase project for the Youth Camp 10–12 December 2026.
-- Run this whole file once in Supabase Dashboard > SQL Editor.
-- This script creates the database objects, RLS policies, storage bucket,
-- public scoreboard RPC and a minimal realtime event stream.
--
-- Important:
-- 1) Create your first camp from the signed-in application. The creator is
--    automatically added as that camp's camp_admin.
-- 2) Do not put a Supabase secret key in browser/client code.
-- 3) This is an initial schema, not a migration to run over an existing app.

begin;

-- ---------------------------------------------------------------------------
-- 1. Extensions, schemas and enums
-- ---------------------------------------------------------------------------
create schema if not exists private;

create extension if not exists pgcrypto with schema extensions;

do $$ begin
  create type public.camp_status as enum ('draft', 'active', 'completed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.camp_role as enum ('camp_admin', 'game_leader');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.activity_category as enum ('game', 'hype_session');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.score_entry_type as enum ('game', 'hype_session', 'bonus', 'penalty', 'correction', 'reversal');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 2. Core tables
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Camp User',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.camps (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null,
  slug text not null unique,
  start_date date not null,
  end_date date not null,
  timezone text not null default 'Africa/Johannesburg',
  status public.camp_status not null default 'draft',
  public_scoreboard_enabled boolean not null default true,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint camps_valid_dates check (end_date >= start_date),
  constraint camps_valid_slug check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create table if not exists public.camp_memberships (
  id uuid primary key default extensions.gen_random_uuid(),
  camp_id uuid not null references public.camps(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.camp_role not null,
  created_at timestamptz not null default now(),
  unique (camp_id, user_id)
);

create table if not exists public.teams (
  id uuid primary key default extensions.gen_random_uuid(),
  camp_id uuid not null references public.camps(id) on delete cascade,
  name text not null,
  colour text not null default '#6B7280',
  logo_path text,
  slogan text,
  captain_name text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, camp_id),
  constraint teams_valid_colour check (colour ~ '^#[0-9A-Fa-f]{6}$'),
  constraint teams_name_not_blank check (length(trim(name)) > 0)
);

create table if not exists public.activities (
  id uuid primary key default extensions.gen_random_uuid(),
  camp_id uuid not null references public.camps(id) on delete cascade,
  name text not null,
  description text,
  category public.activity_category not null,
  max_points integer,
  scoring_rules jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, camp_id),
  constraint activities_name_not_blank check (length(trim(name)) > 0),
  constraint activities_nonnegative_max_points check (max_points is null or max_points >= 0),
  constraint activities_scoring_rules_object check (jsonb_typeof(scoring_rules) = 'object')
);

create table if not exists public.activity_assignments (
  id uuid primary key default extensions.gen_random_uuid(),
  activity_id uuid not null references public.activities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  assigned_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  unique (activity_id, user_id)
);

create table if not exists public.score_entries (
  id uuid primary key default extensions.gen_random_uuid(),
  camp_id uuid not null references public.camps(id) on delete restrict,
  team_id uuid not null,
  activity_id uuid,
  entry_type public.score_entry_type not null,
  points integer not null,
  placement smallint,
  reason text,
  reverses_entry_id uuid references public.score_entries(id) on delete restrict,
  client_submission_id uuid unique,
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint score_entries_team_camp_fk foreign key (team_id, camp_id)
    references public.teams(id, camp_id) on delete restrict,
  constraint score_entries_activity_camp_fk foreign key (activity_id, camp_id)
    references public.activities(id, camp_id) on delete restrict,
  constraint score_entries_nonzero_points check (points <> 0),
  constraint score_entries_placement_range check (placement is null or placement between 1 and 20),
  constraint score_entries_placement_only_for_games check (placement is null or entry_type = 'game'),
  constraint score_entries_reason_required check (
    entry_type in ('game', 'hype_session')
    or (reason is not null and length(trim(reason)) > 0)
  ),
  constraint score_entries_activity_required check (
    (entry_type in ('game', 'hype_session') and activity_id is not null)
    or entry_type not in ('game', 'hype_session')
  ),
  constraint score_entries_points_sign check (
    (entry_type in ('game', 'hype_session', 'bonus') and points > 0)
    or (entry_type = 'penalty' and points < 0)
    or entry_type = 'correction'
    or entry_type = 'reversal'
  ),
  constraint score_entries_reversal_reference check (
    (entry_type = 'reversal' and reverses_entry_id is not null)
    or (entry_type <> 'reversal' and reverses_entry_id is null)
  )
);

-- A reversal is allowed once per original score. Corrections are additional
-- signed ledger entries; existing score rows are never edited or deleted.
create unique index if not exists score_entries_one_reversal_per_original
  on public.score_entries (reverses_entry_id)
  where entry_type = 'reversal' and reverses_entry_id is not null;

create index if not exists camp_memberships_user_camp_idx
  on public.camp_memberships (user_id, camp_id);
create index if not exists teams_camp_active_sort_idx
  on public.teams (camp_id, is_active, sort_order);
create index if not exists activities_camp_active_sort_idx
  on public.activities (camp_id, is_active, sort_order);
create index if not exists assignments_user_activity_idx
  on public.activity_assignments (user_id, activity_id);
create index if not exists score_entries_camp_team_idx
  on public.score_entries (camp_id, team_id, created_at desc);
create index if not exists score_entries_activity_idx
  on public.score_entries (activity_id);

-- Minimal public event stream. It exposes no scores, notes, user IDs or emails.
create table if not exists public.scoreboard_events (
  id bigint generated always as identity primary key,
  camp_id uuid not null references public.camps(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists scoreboard_events_camp_created_idx
  on public.scoreboard_events (camp_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. Private helper functions used by Row Level Security policies
-- ---------------------------------------------------------------------------
create or replace function private.is_camp_member(p_camp_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.camp_memberships m
    where m.camp_id = p_camp_id
      and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_camp_admin(p_camp_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.camp_memberships m
    where m.camp_id = p_camp_id
      and m.user_id = (select auth.uid())
      and m.role = 'camp_admin'::public.camp_role
  );
$$;

create or replace function private.is_assigned_game_leader(p_activity_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.activities a
    join public.camp_memberships m
      on m.camp_id = a.camp_id
     and m.user_id = (select auth.uid())
     and m.role = 'game_leader'::public.camp_role
    join public.activity_assignments aa
      on aa.activity_id = a.id
     and aa.user_id = (select auth.uid())
    where a.id = p_activity_id
  );
$$;

create or replace function private.is_public_camp(p_camp_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.camps c
    where c.id = p_camp_id
      and c.public_scoreboard_enabled = true
      and c.status in ('active'::public.camp_status, 'completed'::public.camp_status)
  );
$$;

create or replace function private.can_view_profile(p_profile_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_profile_id = (select auth.uid())
    or exists (
      select 1
      from public.camp_memberships mine
      join public.camp_memberships theirs on theirs.camp_id = mine.camp_id
      where mine.user_id = (select auth.uid())
        and theirs.user_id = p_profile_id
    );
$$;

-- Storage path format: <camp-uuid>/<team-uuid>/<filename>.
-- The CASE protects the UUID cast from malformed folder names.
create or replace function private.is_camp_admin_for_storage(p_camp_id_text text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when p_camp_id_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then exists (
      select 1 from public.camp_memberships m
      where m.camp_id = p_camp_id_text::uuid
        and m.user_id = (select auth.uid())
        and m.role = 'camp_admin'::public.camp_role
    )
    else false
  end;
$$;

revoke all on function private.is_camp_member(uuid) from public;
revoke all on function private.is_camp_admin(uuid) from public;
revoke all on function private.is_assigned_game_leader(uuid) from public;
revoke all on function private.is_public_camp(uuid) from public;
revoke all on function private.can_view_profile(uuid) from public;
revoke all on function private.is_camp_admin_for_storage(text) from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_camp_member(uuid) to authenticated;
grant execute on function private.is_camp_admin(uuid) to authenticated;
grant execute on function private.is_assigned_game_leader(uuid) to authenticated;
grant execute on function private.is_public_camp(uuid) to anon, authenticated;
grant execute on function private.can_view_profile(uuid) to authenticated;
grant execute on function private.is_camp_admin_for_storage(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Auth and camp-creation triggers
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
             nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
             'Camp User')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_auth_user();
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

create or replace function public.add_camp_creator_as_admin()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.camp_memberships (camp_id, user_id, role)
  values (new.id, new.created_by, 'camp_admin'::public.camp_role)
  on conflict (camp_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_camp_created_add_creator on public.camps;
create trigger on_camp_created_add_creator
after insert on public.camps
for each row execute function public.add_camp_creator_as_admin();
revoke all on function public.add_camp_creator_as_admin() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Score ledger validation and immutability
-- ---------------------------------------------------------------------------
create or replace function public.validate_score_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_activity_category public.activity_category;
  v_original public.score_entries%rowtype;
begin
  if new.created_by is distinct from (select auth.uid()) then
    raise exception 'The score submitter must be the signed-in user.';
  end if;

  if new.activity_id is not null then
    select a.category
      into v_activity_category
    from public.activities a
    where a.id = new.activity_id
      and a.camp_id = new.camp_id;

    if not found then
      raise exception 'The selected activity does not belong to this camp.';
    end if;
  end if;

  if new.entry_type = 'game' and v_activity_category is distinct from 'game'::public.activity_category then
    raise exception 'Game scores must reference a Game activity.';
  end if;

  if new.entry_type = 'hype_session' and v_activity_category is distinct from 'hype_session'::public.activity_category then
    raise exception 'Hype Session scores must reference a Hype Session activity.';
  end if;

  if new.entry_type = 'reversal' then
    select * into v_original
    from public.score_entries s
    where s.id = new.reverses_entry_id;

    if not found then
      raise exception 'The original score entry was not found.';
    end if;

    if v_original.camp_id <> new.camp_id
       or v_original.team_id <> new.team_id
       or new.points <> (0 - v_original.points) then
      raise exception 'A reversal must exactly negate the original score for the same team and camp.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists validate_score_entry_before_insert on public.score_entries;
create trigger validate_score_entry_before_insert
before insert on public.score_entries
for each row execute function public.validate_score_entry();
revoke all on function public.validate_score_entry() from public, anon, authenticated;

create or replace function public.prevent_score_entry_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Score entries are an append-only ledger. Add a correction or reversal instead.';
end;
$$;

drop trigger if exists prevent_score_entry_update_delete on public.score_entries;
create trigger prevent_score_entry_update_delete
before update or delete on public.score_entries
for each row execute function public.prevent_score_entry_changes();
revoke all on function public.prevent_score_entry_changes() from public, anon, authenticated;

create or replace function public.emit_scoreboard_event()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.scoreboard_events (camp_id) values (new.camp_id);
  return new;
end;
$$;

drop trigger if exists score_entry_emit_scoreboard_event on public.score_entries;
create trigger score_entry_emit_scoreboard_event
after insert on public.score_entries
for each row execute function public.emit_scoreboard_event();
revoke all on function public.emit_scoreboard_event() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Public, read-only leaderboard RPC
-- The function returns only public team/score data. It never exposes users,
-- score notes, submitter IDs or private camp settings.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_leaderboard(p_camp_slug text)
returns table (
  team_id uuid,
  team_name text,
  team_colour text,
  logo_path text,
  total_points bigint,
  game_points bigint,
  hype_points bigint,
  other_points bigint,
  game_wins bigint,
  rank_position bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with selected_camp as (
    select c.id
    from public.camps c
    where c.slug = p_camp_slug
      and c.public_scoreboard_enabled = true
      and c.status in ('active'::public.camp_status, 'completed'::public.camp_status)
    limit 1
  ), totals as (
    select
      t.id as team_id,
      t.name as team_name,
      t.colour as team_colour,
      t.logo_path,
      coalesce(sum(se.points), 0)::bigint as total_points,
      coalesce(sum(se.points) filter (where se.entry_type = 'game'::public.score_entry_type), 0)::bigint as game_points,
      coalesce(sum(se.points) filter (where se.entry_type = 'hype_session'::public.score_entry_type), 0)::bigint as hype_points,
      coalesce(sum(se.points) filter (where se.entry_type in ('bonus'::public.score_entry_type, 'penalty'::public.score_entry_type, 'correction'::public.score_entry_type, 'reversal'::public.score_entry_type)), 0)::bigint as other_points,
      count(*) filter (where se.entry_type = 'game'::public.score_entry_type and se.placement = 1)::bigint as game_wins
    from public.teams t
    join selected_camp sc on sc.id = t.camp_id
    left join public.score_entries se
      on se.team_id = t.id
     and se.camp_id = t.camp_id
    where t.is_active = true
    group by t.id, t.name, t.colour, t.logo_path
  )
  select
    totals.team_id,
    totals.team_name,
    totals.team_colour,
    totals.logo_path,
    totals.total_points,
    totals.game_points,
    totals.hype_points,
    totals.other_points,
    totals.game_wins,
    dense_rank() over (
      order by totals.total_points desc,
               totals.game_wins desc,
               totals.game_points desc,
               totals.hype_points desc
    ) as rank_position
  from totals
  order by totals.total_points desc,
           totals.game_wins desc,
           totals.game_points desc,
           totals.hype_points desc,
           totals.team_name asc;
$$;

revoke all on function public.get_public_leaderboard(text) from public;
grant execute on function public.get_public_leaderboard(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.camps enable row level security;
alter table public.camp_memberships enable row level security;
alter table public.teams enable row level security;
alter table public.activities enable row level security;
alter table public.activity_assignments enable row level security;
alter table public.score_entries enable row level security;
alter table public.scoreboard_events enable row level security;

-- Explicit table privileges: grants and RLS policies work together.
-- Remove the default anonymous privileges from all private application tables.
revoke all on public.profiles from anon;
revoke all on public.camps from anon;
revoke all on public.camp_memberships from anon;
revoke all on public.teams from anon;
revoke all on public.activities from anon;
revoke all on public.activity_assignments from anon;
revoke all on public.score_entries from anon;
revoke all on public.scoreboard_events from anon;

grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.camps to authenticated;
grant select, insert, update, delete on public.camp_memberships to authenticated;
grant select, insert, update on public.teams to authenticated;
grant select, insert, update on public.activities to authenticated;
grant select, insert, delete on public.activity_assignments to authenticated;
grant select, insert on public.score_entries to authenticated;
grant select on public.scoreboard_events to anon, authenticated;

-- Profiles: each user can edit their own display name. Camp colleagues can
-- see each other's display names, but no public profile access is granted.
drop policy if exists "Profiles are visible within shared camps" on public.profiles;
create policy "Profiles are visible within shared camps"
on public.profiles for select to authenticated
using ((select private.can_view_profile(id)));

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Camps: any signed-in user may create a camp as its creator; the trigger adds
-- them as camp_admin. Only camp members can read a camp; only admins edit it.
drop policy if exists "Members read their camps" on public.camps;
create policy "Members read their camps"
on public.camps for select to authenticated
using ((select private.is_camp_member(id)));

drop policy if exists "Authenticated users create camps for themselves" on public.camps;
create policy "Authenticated users create camps for themselves"
on public.camps for insert to authenticated
with check (created_by = (select auth.uid()));

drop policy if exists "Camp admins update camps" on public.camps;
create policy "Camp admins update camps"
on public.camps for update to authenticated
using ((select private.is_camp_admin(id)))
with check ((select private.is_camp_admin(id)));

-- Memberships: admins manage roles; camp members can see membership rows.
drop policy if exists "Camp members read memberships" on public.camp_memberships;
create policy "Camp members read memberships"
on public.camp_memberships for select to authenticated
using ((select private.is_camp_member(camp_id)));

drop policy if exists "Camp admins add memberships" on public.camp_memberships;
create policy "Camp admins add memberships"
on public.camp_memberships for insert to authenticated
with check ((select private.is_camp_admin(camp_id)));

drop policy if exists "Camp admins update memberships" on public.camp_memberships;
create policy "Camp admins update memberships"
on public.camp_memberships for update to authenticated
using ((select private.is_camp_admin(camp_id)))
with check ((select private.is_camp_admin(camp_id)));

drop policy if exists "Camp admins remove memberships" on public.camp_memberships;
create policy "Camp admins remove memberships"
on public.camp_memberships for delete to authenticated
using ((select private.is_camp_admin(camp_id)));

-- Teams: all camp members can read; only admins can create/edit/deactivate.
drop policy if exists "Camp members read teams" on public.teams;
create policy "Camp members read teams"
on public.teams for select to authenticated
using ((select private.is_camp_member(camp_id)));

drop policy if exists "Camp admins create teams" on public.teams;
create policy "Camp admins create teams"
on public.teams for insert to authenticated
with check ((select private.is_camp_admin(camp_id)));

drop policy if exists "Camp admins update teams" on public.teams;
create policy "Camp admins update teams"
on public.teams for update to authenticated
using ((select private.is_camp_admin(camp_id)))
with check ((select private.is_camp_admin(camp_id)));

-- Activities: all camp members can read; only admins configure them.
drop policy if exists "Camp members read activities" on public.activities;
create policy "Camp members read activities"
on public.activities for select to authenticated
using ((select private.is_camp_member(camp_id)));

drop policy if exists "Camp admins create activities" on public.activities;
create policy "Camp admins create activities"
on public.activities for insert to authenticated
with check (
  (select private.is_camp_admin(camp_id))
  and created_by = (select auth.uid())
);

drop policy if exists "Camp admins update activities" on public.activities;
create policy "Camp admins update activities"
on public.activities for update to authenticated
using ((select private.is_camp_admin(camp_id)))
with check ((select private.is_camp_admin(camp_id)));

-- Assignments: camp members may view them; admins assign/remove game leaders.
drop policy if exists "Camp members read activity assignments" on public.activity_assignments;
create policy "Camp members read activity assignments"
on public.activity_assignments for select to authenticated
using (
  exists (
    select 1 from public.activities a
    where a.id = activity_id
      and (select private.is_camp_member(a.camp_id))
  )
);

drop policy if exists "Camp admins assign game leaders" on public.activity_assignments;
create policy "Camp admins assign game leaders"
on public.activity_assignments for insert to authenticated
with check (
  assigned_by = (select auth.uid())
  and exists (
    select 1 from public.activities a
    where a.id = activity_id
      and (select private.is_camp_admin(a.camp_id))
  )
  and exists (
    select 1 from public.activities a
    join public.camp_memberships m on m.camp_id = a.camp_id
    where a.id = activity_id
      and m.user_id = activity_assignments.user_id
      and m.role = 'game_leader'::public.camp_role
  )
);

drop policy if exists "Camp admins remove game leader assignments" on public.activity_assignments;
create policy "Camp admins remove game leader assignments"
on public.activity_assignments for delete to authenticated
using (
  exists (
    select 1 from public.activities a
    where a.id = activity_id
      and (select private.is_camp_admin(a.camp_id))
  )
);

-- Scores: all camp members can inspect the ledger. Assigned game leaders can
-- submit only game/Hype Session points for activities assigned to them.
-- Camp admins can submit all entry types. No update/delete policies exist.
drop policy if exists "Camp members read score ledger" on public.score_entries;
create policy "Camp members read score ledger"
on public.score_entries for select to authenticated
using ((select private.is_camp_member(camp_id)));

drop policy if exists "Admins and assigned leaders submit scores" on public.score_entries;
create policy "Admins and assigned leaders submit scores"
on public.score_entries for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    (select private.is_camp_admin(camp_id))
    or (
      entry_type in ('game'::public.score_entry_type, 'hype_session'::public.score_entry_type)
      and (select private.is_assigned_game_leader(activity_id))
    )
  )
);

-- Public can subscribe only to minimal event pings for active/completed camps
-- whose scoreboard has been enabled. Actual standings come from the RPC above.
drop policy if exists "Public can read enabled scoreboard events" on public.scoreboard_events;
create policy "Public can read enabled scoreboard events"
on public.scoreboard_events for select to anon, authenticated
using ((select private.is_public_camp(camp_id)));

-- ---------------------------------------------------------------------------
-- 8. Team logo storage
-- Public bucket means logo URLs can be shown on the public projector page.
-- Upload/update/delete are restricted to camp admins by the camp UUID folder.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'team-logos',
  'team-logos',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

grant select, insert, update, delete on storage.objects to authenticated;
grant select on storage.objects to anon;

drop policy if exists "Anyone can view team logos" on storage.objects;
create policy "Anyone can view team logos"
on storage.objects for select to anon, authenticated
using (bucket_id = 'team-logos');

drop policy if exists "Camp admins upload team logos" on storage.objects;
create policy "Camp admins upload team logos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'team-logos'
  and private.is_camp_admin_for_storage((storage.foldername(name))[1])
);

drop policy if exists "Camp admins update team logos" on storage.objects;
create policy "Camp admins update team logos"
on storage.objects for update to authenticated
using (
  bucket_id = 'team-logos'
  and private.is_camp_admin_for_storage((storage.foldername(name))[1])
)
with check (
  bucket_id = 'team-logos'
  and private.is_camp_admin_for_storage((storage.foldername(name))[1])
);

drop policy if exists "Camp admins delete team logos" on storage.objects;
create policy "Camp admins delete team logos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'team-logos'
  and private.is_camp_admin_for_storage((storage.foldername(name))[1])
);

-- ---------------------------------------------------------------------------
-- 9. Enable Realtime for the minimal scoreboard event table
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'scoreboard_events'
  ) then
    alter publication supabase_realtime add table public.scoreboard_events;
  end if;
end;
$$;

commit;

-- ---------------------------------------------------------------------------
-- 10. Quick verification queries (run separately after setup if desired)
-- ---------------------------------------------------------------------------
-- select table_name from information_schema.tables
-- where table_schema = 'public' order by table_name;
--
-- select * from storage.buckets where id = 'team-logos';
--
-- After creating a camp and setting status='active', test the public RPC:
-- select * from public.get_public_leaderboard('youth-camp-2026');
