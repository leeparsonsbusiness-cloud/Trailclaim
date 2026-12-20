-- Trailclaim Slice 1 PostGIS Schema (synced with Supabase migration slice1_postgis_schema)
create extension if not exists postgis;

create table if not exists public.parks (
  id text primary key,
  name text not null,
  region text not null
);

create table if not exists public.trails (
  id text primary key,
  park_id text not null references public.parks(id) on delete cascade,
  name text not null,
  distance_mi numeric not null check (distance_mi > 0),
  elevation_gain_ft integer not null check (elevation_gain_ft >= 0),
  summit_elevation_ft integer,
  biome_id text not null check (biome_id in ('alpine_snow','socal_coastal','high_desert','pnw_rainforest','appalachian_autumn','volcanic_basalt','high_sierra')),
  is_summit boolean not null default false,
  difficulty text not null check (difficulty in ('easy','moderate','hard')),
  condition_note text not null,
  expected_rocks text[] not null default '{}',
  elevation_profile jsonb not null default '[]'::jsonb,
  offline_pack_mb numeric not null default 4.2,
  route geography(LineString, 4326),
  summit_point geography(Point, 4326)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique,
  display_name text not null default 'Trailclaim Hiker',
  home_biome text default 'alpine_snow',
  created_at timestamptz not null default now()
);

create table if not exists public.hikes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trail_id text not null references public.trails(id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  distance_mi numeric not null default 0 check (distance_mi >= 0),
  elevation_gain_ft integer not null default 0 check (elevation_gain_ft >= 0),
  duration_sec integer not null default 0 check (duration_sec >= 0),
  track geography(LineString, 4326),
  route_coverage_pct numeric not null default 0 check (route_coverage_pct >= 0 and route_coverage_pct <= 100),
  max_speed_mph numeric not null default 0 check (max_speed_mph >= 0),
  gps_verified boolean not null default false,
  is_offline_synced boolean not null default false
);

create table if not exists public.real_rock_collection (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trail_id text not null references public.trails(id) on delete cascade,
  rock_name text not null,
  observed_at timestamptz not null default now(),
  photo_path text,
  confidence numeric,
  region_idx integer not null default 0,
  fuzzed_zone text,
  exact_point geography(Point, 4326)
);

create table if not exists public.game_inventory (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_code text not null,
  quantity integer not null check (quantity >= 0),
  primary key (user_id, item_code)
);

create index if not exists idx_trails_park_id on public.trails(park_id);
create index if not exists idx_trails_route_gist on public.trails using gist(route);
create index if not exists idx_trails_summit_gist on public.trails using gist(summit_point);
create index if not exists idx_hikes_user_id on public.hikes(user_id);
create index if not exists idx_hikes_trail_id on public.hikes(trail_id);
create index if not exists idx_hikes_track_gist on public.hikes using gist(track);
create index if not exists idx_rocks_user_id on public.real_rock_collection(user_id);

alter table public.parks enable row level security;
alter table public.trails enable row level security;
alter table public.profiles enable row level security;
alter table public.hikes enable row level security;
alter table public.real_rock_collection enable row level security;
alter table public.game_inventory enable row level security;

create policy parks_read on public.parks for select to anon, authenticated using (true);
create policy trails_read on public.trails for select to anon, authenticated using (true);
create policy profiles_read_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy hikes_read_own on public.hikes for select to authenticated using ((select auth.uid()) = user_id);
create policy hikes_insert_own on public.hikes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy hikes_update_own on public.hikes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy rocks_read_own on public.real_rock_collection for select to authenticated using ((select auth.uid()) = user_id);
create policy rocks_insert_own on public.real_rock_collection for insert to authenticated with check ((select auth.uid()) = user_id);
create policy game_inv_read_own on public.game_inventory for select to authenticated using ((select auth.uid()) = user_id);
