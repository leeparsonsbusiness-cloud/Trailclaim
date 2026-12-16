create extension if not exists postgis;
create table parks(id text primary key, name text not null, region text not null);
create table trails(
 id text primary key, park_id text not null references parks,
 name text not null, distance_mi numeric not null check(distance_mi>0),
 elevation_gain_ft integer not null check(elevation_gain_ft>=0),
 biome_id text not null check(biome_id in ('alpine_snow','socal_coastal','high_desert','pnw_rainforest','appalachian_autumn','volcanic_basalt','high_sierra')),
 is_summit boolean not null, difficulty text not null check(difficulty in ('easy','moderate','hard')),
 condition_note text not null, expected_rocks text[] not null, route geography(LineString,4326)
);
create table real_rock_collection(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users,
 trail_id text not null references trails, rock_name text not null, observed_at timestamptz not null default now()
);
create table game_inventory(
 user_id uuid not null references auth.users, item_code text not null, quantity integer not null check(quantity>=0),
 primary key(user_id,item_code)
);
alter table parks enable row level security;
alter table trails enable row level security;
alter table real_rock_collection enable row level security;
alter table game_inventory enable row level security;
create policy parks_read on parks for select using(true);
create policy trails_read on trails for select using(true);
create policy own_trophies on real_rock_collection for select using(auth.uid()=user_id);
-- Only trusted server writes. No client policies for Phase 3.
