-- Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.airports (
  id uuid primary key default gen_random_uuid(),
  iata_code text not null unique,
  name text not null,
  municipality text,
  country_name text,
  latitude double precision not null,
  longitude double precision not null,
  created_at timestamptz not null default now(),
  constraint airports_iata_format check (iata_code ~ '^[A-Z]{3}$'),
  constraint airports_latitude_range check (latitude between -90 and 90),
  constraint airports_longitude_range check (longitude between -180 and 180)
);

create table if not exists public.aircraft_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  origin_airport_id uuid not null references public.airports(id) on delete restrict,
  destination_airport_id uuid not null references public.airports(id) on delete restrict,
  flight_number text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint route_distinct_airports check (origin_airport_id <> destination_airport_id),
  constraint route_direction_unique unique (origin_airport_id, destination_airport_id)
);

create table if not exists public.route_aircraft (
  route_id uuid not null references public.routes(id) on delete cascade,
  aircraft_type_id uuid not null references public.aircraft_types(id) on delete cascade,
  primary key (route_id, aircraft_type_id)
);

alter table public.airports enable row level security;
alter table public.aircraft_types enable row level security;
alter table public.routes enable row level security;
alter table public.route_aircraft enable row level security;

drop policy if exists "Public can read airports" on public.airports;
create policy "Public can read airports" on public.airports for select using (true);
drop policy if exists "Authenticated users manage airports" on public.airports;
create policy "Authenticated users manage airports" on public.airports for all to authenticated using (true) with check (true);

drop policy if exists "Public can read aircraft types" on public.aircraft_types;
create policy "Public can read aircraft types" on public.aircraft_types for select using (true);
drop policy if exists "Authenticated users manage aircraft types" on public.aircraft_types;
create policy "Authenticated users manage aircraft types" on public.aircraft_types for all to authenticated using (true) with check (true);

drop policy if exists "Public can read active routes" on public.routes;
create policy "Public can read active routes" on public.routes for select using (is_active = true);
drop policy if exists "Authenticated users manage routes" on public.routes;
create policy "Authenticated users manage routes" on public.routes for all to authenticated using (true) with check (true);

drop policy if exists "Public can read route aircraft" on public.route_aircraft;
create policy "Public can read route aircraft" on public.route_aircraft for select using (
  exists (select 1 from public.routes r where r.id = route_id and r.is_active = true)
);
drop policy if exists "Authenticated users manage route aircraft" on public.route_aircraft;
create policy "Authenticated users manage route aircraft" on public.route_aircraft for all to authenticated using (true) with check (true);

create index if not exists routes_origin_idx on public.routes(origin_airport_id);
create index if not exists routes_destination_idx on public.routes(destination_airport_id);
create index if not exists route_aircraft_type_idx on public.route_aircraft(aircraft_type_id);
