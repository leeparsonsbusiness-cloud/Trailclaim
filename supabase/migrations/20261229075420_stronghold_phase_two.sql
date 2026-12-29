-- Staging first. The parent already provides auth, PostGIS, hikes, trails,
-- real_rock_collection, profiles and game_inventory. Never rewrite observations.
begin;
create schema stronghold_private;
revoke all on schema stronghold_private from public,anon,authenticated;
grant usage on schema stronghold_private to authenticated,service_role;

create table stronghold_private.kingdom (
  owner uuid primary key references auth.users(id) on delete cascade,
  region text not null,
  revision integer not null default 0,
  state jsonb,
  last_write uuid,
  updated_at timestamptz not null default now()
);
create table stronghold_private.evidence (
  owner uuid references auth.users(id) on delete cascade,
  capture uuid not null, fingerprint text not null,
  observed timestamptz not null, candidates text[] not null,
  confidence integer not null check(confidence between 0 and 100),
  live boolean not null, historical boolean not null default false,
  primary key(owner,capture)
);
create table stronghold_private.history (
  owner uuid references auth.users(id) on delete cascade,
  hike_id uuid not null,
  primary key(owner,hike_id)
);
create table stronghold_private.receipt (
  owner uuid references auth.users(id) on delete cascade,
  kind text not null check(kind in ('scan','hike','founder')),
  source uuid not null,
  fingerprint text,
  route_stamp text,
  mineral integer,
  payload jsonb not null,
  primary key(owner,kind,source),
  unique(owner,fingerprint)
);
create index stronghold_discovery on stronghold_private.receipt(owner,mineral) where kind='scan';
alter table stronghold_private.kingdom enable row level security;
alter table stronghold_private.evidence enable row level security;
alter table stronghold_private.history enable row level security;
alter table stronghold_private.receipt enable row level security;
revoke all on all tables in schema stronghold_private from public,anon,authenticated,service_role;

-- Freeze the historical cohort at rollout. Backdating a later insert cannot
-- bypass the scanner. Old finds must also match a verified track below.
insert into stronghold_private.history
 select user_id,id from public.hikes where gps_verified and status='verified';
insert into stronghold_private.evidence(owner,capture,fingerprint,observed,candidates,confidence,live,historical)
 select user_id,id,'old:'||md5(photo_path),observed_at,array[rock_name],confidence::int,false,true
 from public.real_rock_collection
 where confidence between 80 and 100 and nullif(photo_path,'') is not null and exact_point is not null and observed_at is not null;

create function stronghold_private.region(park text) returns text
language sql immutable set search_path='' as $$
 select case when park in ('cuyahoga','hocking-hills','mohican-ohio') or park like '%ohio%' then 'ohio_appalachia'
 when park in ('joshua-tree','zion','grand-canyon') or park like '%desert%' then 'desert_sw'
 when park ~ '(olympic|rainier|cascades|oregon|pnw)' then 'pnw_coastal'
 else 'sierra_ca' end
$$;

-- Deliberately conservative. Unrecognized identifications remain in the museum.
create function stronghold_private.mineral(label text) returns int
language sql immutable set search_path='' as $$
 select case
 when v in ('cobblestone','cobble','river cobble','river stone','river pebble') then 0
 when v='limestone' then 1
 when v in ('quartz','clear quartz','milky quartz','rose quartz','smoky quartz','vein quartz') then 2
 when v='amethyst' then 3
 when v in ('iron ore','hematite','magnetite') then 4
 when v in ('copper','native copper') then 5
 when v='marble' then 6 when v='pyrite' then 7
 when v in ('geode','quartz geode') then 8 when v='fossil' then 9
 when v in ('granite','sierra granite') then 10
 when v in ('sandstone','berea sandstone','red sandstone') then 11
 when v in ('flint','ohio flint') then 12
 when v in ('obsidian','volcanic obsidian') then 13
 when v in ('basalt','basalt stone','vesicular basalt') then 14 else -1 end
 from (select lower(trim(label)) as v) names
$$;

-- Only the authenticated identification service can attest a model result.
-- It supplies the user it verified, never an identity taken from the request body.
create function stronghold_private.attest(p_owner uuid,p_capture uuid,p_hash text,p_time timestamptz,
 p_names text[],p_confidence integer,p_live boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if (auth.jwt()->>'role') is distinct from 'service_role' then raise insufficient_privilege; end if;
 if p_hash !~ '^[a-f0-9]{64}$' or p_time>now()+interval '5 minutes' or
    p_time<now()-interval '90 days' or cardinality(p_names) not between 1 and 2 then
   raise exception 'Invalid evidence';
 end if;
 insert into stronghold_private.evidence as e(owner,capture,fingerprint,observed,candidates,confidence,live)
 values(p_owner,p_capture,p_hash,p_time,p_names,p_confidence,p_live)
 on conflict(owner,capture) do update set candidates=excluded.candidates,confidence=excluded.confidence
 where e.fingerprint=excluded.fingerprint and not e.historical;
 if not found then raise exception 'Capture already assigned'; end if;
end $$;
create function public.stronghold_attest(p_owner uuid,p_capture uuid,p_hash text,p_time timestamptz,
 p_names text[],p_confidence integer,p_live boolean) returns void
language sql security invoker set search_path='' as $$
 select stronghold_private.attest(p_owner,p_capture,p_hash,p_time,p_names,p_confidence,p_live)
$$;

-- A per-owner row lock serializes discovery bonuses and saves across devices.
-- The receipt and its gross earnings counters always commit together.
create function stronghold_private.open_game(p_owner uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); k stronghold_private.kingdom; h record; r record;
 item int; stock int; qty int; bonus int; miles numeric; gain int; trails int;
 region_id text; family text; grant_body jsonb; hike_region text; eligible boolean;
begin
 if u is null or u is distinct from p_owner then raise insufficient_privilege; end if;
 insert into stronghold_private.kingdom(owner,region)
 values(u,stronghold_private.region((select active_park_id from public.profiles where id=u)))
 on conflict do nothing;
 select * into strict k from stronghold_private.kingdom where owner=u for update;

 -- The existing app allows hikers to edit their own rows. Recheck the route,
 -- summit and plausible distance here before issuing any game receipts.
 for h in
  select a.id,a.completed_at,a.trail_id,md5(a.track::text||':'||a.trail_id||':'||a.duration_sec::text) as stamp,stronghold_private.region(t.park_id) as area,
   round(least(a.distance_mi,t.distance_mi*1.25,public.st_length(a.track)/1609.344)::numeric,3) as mi,
   least(greatest(a.elevation_gain_ft,0),t.elevation_gain_ft) as ft,
   hist.hike_id is not null as historical
  from public.hikes a join public.trails t on t.id=a.trail_id
  left join stronghold_private.history hist on hist.owner=u and hist.hike_id=a.id
  where a.user_id=u and a.gps_verified and a.status='verified' and not a.is_custom
   and a.max_speed_mph between 0 and 15 and a.duration_sec between 1 and 172800
   and a.completed_at<=now()+interval '5 minutes' and a.distance_mi>0
   and a.distance_mi*3600/nullif(a.duration_sec,0)::numeric<=15
   and a.track is not null and t.route is not null
   and not exists(select from stronghold_private.receipt where owner=u and kind='hike' and source=a.id)
   and (not t.is_summit or (t.summit_point is not null and public.st_dwithin(a.track,t.summit_point,76)))
   and public.st_length(public.st_intersection(t.route::public.geometry,public.st_buffer(a.track,46)::public.geometry)::public.geography)
       >=0.75*nullif(public.st_length(t.route),0)
  order by a.completed_at,a.id
 loop
  if h.mi is null or h.mi<=0 then continue; end if;
  qty:=case when h.historical then 0 else 3*greatest(25,floor(h.mi*12)::int) end;
  grant_body:=jsonb_build_object('id',h.id,'type','hike','region',h.area,'at',floor(extract(epoch from h.completed_at)*1000),
    'miles',h.mi,'history',h.historical,'amount',qty,'gain',h.ft);
  insert into stronghold_private.receipt(owner,kind,source,payload,route_stamp,fingerprint)
   values(u,'hike',h.id,grant_body,h.stamp,'route:'||h.trail_id||':'||floor(extract(epoch from h.completed_at))::text)
   on conflict do nothing;
 end loop;

 if not exists(select from stronghold_private.receipt where owner=u and kind='founder') then
  select coalesce(sum((payload->>'miles')::numeric),0),coalesce(sum((payload->>'gain')::int),0),count(distinct a.trail_id)
  into miles,gain,trails from stronghold_private.receipt e join public.hikes a on a.id=e.source and a.user_id=u
  where e.owner=u and e.kind='hike' and (e.payload->>'history')::boolean;
  insert into stronghold_private.receipt(owner,kind,source,payload)
   values(u,'founder',u,jsonb_build_object('type','founder','id',u,'region',k.region,
    'trails',trails,'miles',miles,'gain',gain,'amount',least(1500,floor(trails*6+miles*2+gain/100.0))));
 end if;

 for r in
  select a.id,a.rock_name,a.exact_point,a.trail_id,e.observed,e.fingerprint,e.live,e.historical,
   stronghold_private.mineral(a.rock_name) as idx
  from public.real_rock_collection a join stronghold_private.evidence e on e.owner=u and e.capture=a.id
  where a.user_id=u and a.rock_name=any(e.candidates) and e.confidence>=60
    and not exists(select from stronghold_private.receipt where owner=u and (source=a.id or fingerprint=e.fingerprint))
  order by e.observed,a.id
 loop
  item:=r.idx;
  if item<0 then continue; end if;
  select e.payload->>'region' into hike_region from public.hikes a
    join stronghold_private.receipt e on e.owner=u and e.source=a.id and e.kind='hike'
    where a.user_id=u and a.gps_verified and a.status='verified'
      and e.route_stamp=md5(a.track::text||':'||a.trail_id||':'||a.duration_sec::text)
      and (r.trail_id is null or a.trail_id=r.trail_id)
      and r.observed between a.completed_at-make_interval(secs=>a.duration_sec)-interval '2 minutes'
                          and a.completed_at+interval '2 minutes'
      and public.st_dwithin(r.exact_point,a.track,120)
      and floor(extract(epoch from a.completed_at)*1000)=(e.payload->>'at')::numeric
    order by a.completed_at,a.id limit 1;
  eligible:=hike_region is not null;
  if r.historical and (not eligible or
    (select count(*) from stronghold_private.receipt where owner=u and kind='scan' and (payload->>'history')::boolean)>=10)
    then continue; end if;
  -- Wait for an active hike to finish or arrive through its own offline queue.
  if r.live and not eligible and r.observed>now()-interval '48 hours' then continue; end if;
  region_id:=coalesce(hike_region,(select stronghold_private.region(park_id) from public.trails where id=r.trail_id),k.region);
  bonus:=case when exists(select from stronghold_private.receipt where owner=u and kind='scan' and mineral=item)
     then 0 else 150 end;
  qty:=case when eligible then 100 else 25 end;
  if bonus=0 then qty:=qty/2; end if;
  if r.historical then qty:=25; bonus:=0; end if;
  stock:=case item when 10 then 0 when 11 then case when lower(trim(r.rock_name))='red sandstone' or
    (region_id='desert_sw' and lower(trim(r.rock_name))<>'berea sandstone') then 4 else 2 end
    when 12 then 3 when 13 then 5 when 14 then 6 else null end;
  grant_body:=jsonb_build_object('type','scan','id',r.id,'region',region_id,'at',floor(extract(epoch from r.observed)*1000),
   'index',item,'stock',stock,'onHike',eligible,'bonus',bonus,'amount',qty+bonus,'history',r.historical);
  insert into stronghold_private.receipt(owner,kind,source,fingerprint,mineral,payload)
   values(u,'scan',r.id,r.fingerprint,item,grant_body) on conflict do nothing;
  if found then
   family:=case when stock is null then 'ore.'||item else 'bank.'||stock end;
   insert into public.game_inventory as inv(user_id,item_code,quantity) values(u,'stronghold.earned.'||family,qty+bonus)
   on conflict(user_id,item_code) do update set quantity=inv.quantity+excluded.quantity;
  end if;
 end loop;
 return jsonb_build_object('owner',u,'region',k.region,'revision',k.revision,'state',k.state,'token',k.last_write,
  'receipts',(select coalesce(jsonb_agg(payload order by kind,source),'[]') from stronghold_private.receipt where owner=u),
  'museum',(select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'rockName',left(a.rock_name,96),
    'at',floor(extract(epoch from a.observed_at)*1000),'index',stronghold_private.mineral(a.rock_name),
    'pending',coalesce(e.live and not e.historical and e.observed>now()-interval '48 hours' and e.confidence>=60
      and a.rock_name=any(e.candidates) and stronghold_private.mineral(a.rock_name)>=0 and
      not exists(select from stronghold_private.receipt where owner=u and fingerprint=e.fingerprint),false))
    order by a.observed_at desc,a.id),'[]')
    from public.real_rock_collection a left join stronghold_private.evidence e on e.owner=u and e.capture=a.id
    where a.user_id=u));
end $$;

create function public.stronghold_open(p_owner uuid) returns jsonb language sql security invoker set search_path=''
 as $$ select stronghold_private.open_game(p_owner) $$;

-- Solo saves are private snapshots, never authorization for payments, trading,
-- claims or multiplayer. The cursor and consumed rewards are saved together.
create function stronghold_private.save_game(p_owner uuid,p_revision integer,p_token uuid,p_state jsonb)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); k stronghold_private.kingdom;
begin
 if u is null or u is distinct from p_owner then raise insufficient_privilege; end if;
 select * into strict k from stronghold_private.kingdom where owner=u for update;
 if p_token is null or p_revision is null then raise exception 'Missing write identity'; end if;
 if p_token=k.last_write then return jsonb_build_object('revision',k.revision,'token',p_token); end if;
 if p_revision<>k.revision then return jsonb_build_object('conflict',true,'revision',k.revision); end if;
 if p_state#>>'{home,id}' is distinct from u::text or p_state#>>'{home,region}' is distinct from k.region
   or jsonb_typeof(p_state#>'{home,buildings}') is distinct from 'array'
   or jsonb_typeof(p_state#>'{journal,ore}') is distinct from 'array'
   or jsonb_typeof(p_state->'bank') is distinct from 'array'
   or p_state#>'{journal,exhibits}' is distinct from '[]'::jsonb
   or octet_length(p_state::text)>3000000 then raise exception 'Invalid private snapshot'; end if;
 update stronghold_private.kingdom set revision=revision+1,state=p_state,last_write=p_token,updated_at=now() where owner=u;
 return jsonb_build_object('revision',k.revision+1,'token',p_token);
end $$;
create function public.stronghold_save(p_owner uuid,p_revision integer,p_token uuid,p_state jsonb)
 returns jsonb language sql security invoker set search_path=''
 as $$ select stronghold_private.save_game(p_owner,p_revision,p_token,p_state) $$;

revoke execute on all functions in schema stronghold_private from public,anon,authenticated,service_role;
revoke execute on function public.stronghold_attest,public.stronghold_open,public.stronghold_save from public,anon,authenticated,service_role;
grant execute on function stronghold_private.attest,public.stronghold_attest to service_role;
grant execute on function stronghold_private.open_game,stronghold_private.save_game,public.stronghold_open,public.stronghold_save to authenticated;
commit;
