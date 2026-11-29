-- Daily Tracker schema. Paste into Supabase → SQL Editor → Run. Safe to re-run.
--
-- Every table follows the same sync contract:
--   (user_id, id)       primary key; id is generated on the device (text)
--   updated_at          set by the device on each edit; the newest edit wins
--   deleted             soft delete so deletions sync to other devices
--   server_updated_at   set by the server; devices pull rows newer than their last cursor

create or replace function public.sync_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    -- Ignore stale writes from a device whose edit is older than what we already have.
    if new.updated_at < old.updated_at then
      return old;
    end if;
    new.user_id := old.user_id;
  end if;
  new.server_updated_at := now();
  return new;
end $$;

do $$
declare
  t text;
  defs jsonb := jsonb_build_object(
    'tasks',        'name text not null, sort_order int not null default 0, archived boolean not null default false',
    'task_checks',  'task_id text not null, date date not null, done boolean not null default true',
    'machines',     'name text not null, notes text',
    'exercises',    'name text not null, machine_id text, notes text, archived boolean not null default false',
    'workouts',     'date date not null, name text, started_at timestamptz not null, ended_at timestamptz, notes text',
    'sets',         'workout_id text not null, exercise_id text not null, set_no int not null, reps int, weight_kg double precision, done boolean not null default false, created_at timestamptz not null',
    'body_weights', 'date date not null, weight_kg double precision not null',
    'goals',        'kind text not null, title text, target double precision not null, start_value double precision, start_date date not null, target_date date, exercise_id text, target_reps int, archived boolean not null default false'
  );
begin
  for t in select jsonb_object_keys(defs) loop
    execute format(
      'create table if not exists public.%I (
         user_id uuid not null default auth.uid() references auth.users on delete cascade,
         id text not null,
         updated_at timestamptz not null,
         deleted boolean not null default false,
         server_updated_at timestamptz not null default now(),
         %s,
         primary key (user_id, id)
       )', t, defs->>t);
    execute format('create index if not exists %I on public.%I (user_id, server_updated_at)', t || '_sync_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('drop trigger if exists sync_guard on public.%I', t);
    execute format(
      'create trigger sync_guard before insert or update on public.%I
         for each row execute function public.sync_guard()', t);
  end loop;
end $$;

-- Columns added after the first release (no-ops on a fresh install).
alter table public.workouts add column if not exists name text;
alter table public.goals add column if not exists target_reps int;
