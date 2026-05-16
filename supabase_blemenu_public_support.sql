-- BLEMENU public menu app support
-- Run only if your tables use Row Level Security and the public menu app cannot read/insert.
-- Review policies before using in production.

-- Required columns used by the public menu app:
alter table hospitality_events
add column if not exists source_venue_id uuid,
add column if not exists artist_id uuid,
add column if not exists menu_source_id uuid,
add column if not exists public_base_url text,
add column if not exists logo_url text,
add column if not exists background_url text,
add column if not exists accent_color text default '#ff0a8a',
add column if not exists updated_at timestamptz default now();

alter table hospitality_menu_sources
add column if not exists source_venue_id uuid,
add column if not exists source_type text default 'restaurant',
add column if not exists partner_name text,
add column if not exists is_active boolean default true,
add column if not exists created_at timestamptz default now();

alter table hospitality_menu_items
add column if not exists menu_source_id uuid,
add column if not exists section text,
add column if not exists title text,
add column if not exists description text,
add column if not exists price numeric,
add column if not exists is_active boolean default true,
add column if not exists sort_order int default 0,
add column if not exists created_at timestamptz default now();

create table if not exists hospitality_event_menu_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references hospitality_events(id) on delete cascade,
  menu_item_id uuid references hospitality_menu_items(id),
  is_available boolean default true,
  created_at timestamptz default now()
);

create unique index if not exists hospitality_event_menu_items_unique
on hospitality_event_menu_items(event_id, menu_item_id);

-- Hospitality guest directory for public artist-party ordering.
create table if not exists artist_party_members (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null,
  display_name text not null,
  role_title text,
  instrument text,
  phone text,
  email text,
  default_pickup_location text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists hospitality_member_orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  party_member_id uuid not null,
  order_request_id uuid,
  created_at timestamptz default now(),
  unique(event_id, party_member_id)
);

-- Set your new public base URL on existing hospitality events:
update hospitality_events
set public_base_url = 'https://menu.blacklabelvip.app'
where public_base_url is null
   or public_base_url = ''
   or public_base_url like '%vercel.app%';

-- Seed Klincher.
insert into artist_party_members (
  artist_id,
  display_name,
  role_title,
  instrument,
  default_pickup_location,
  is_active
)
values
('92041554-19ed-476f-a3ec-a73173590a50', 'Brok Spiker', 'Hospitality Guest', 'Vocals', 'Green Room', true),
('92041554-19ed-476f-a3ec-a73173590a50', 'Alex Baumgarten', 'Hospitality Guest', null, 'Green Room', true),
('92041554-19ed-476f-a3ec-a73173590a50', 'Aaron Dotson', 'Hospitality Guest', 'Guitar', 'Green Room', true),
('92041554-19ed-476f-a3ec-a73173590a50', 'Brandon Parke', 'Hospitality Guest', 'Guitar', 'Green Room', true),
('92041554-19ed-476f-a3ec-a73173590a50', 'Jackson Sarver', 'Hospitality Guest', 'Drums', 'Green Room', true)
on conflict do nothing;

-- Optional public read/write policies for active public menu pages.
-- Uncomment if RLS blocks the public app.

-- alter table hospitality_events enable row level security;
-- alter table hospitality_menu_sources enable row level security;
-- alter table hospitality_menu_items enable row level security;
-- alter table hospitality_event_menu_items enable row level security;
-- alter table venues enable row level security;
-- alter table artists enable row level security;
-- alter table hospitality_order_requests enable row level security;
-- alter table artist_party_members enable row level security;
-- alter table hospitality_member_orders enable row level security;

-- create policy "Public can read active hospitality events"
-- on hospitality_events for select
-- to anon
-- using (is_active = true);

-- create policy "Public can read active hospitality menu sources"
-- on hospitality_menu_sources for select
-- to anon
-- using (coalesce(is_active, true) = true);

-- create policy "Public can read active hospitality menu items"
-- on hospitality_menu_items for select
-- to anon
-- using (coalesce(is_active, true) = true);

-- create policy "Public can read available event menu items"
-- on hospitality_event_menu_items for select
-- to anon
-- using (coalesce(is_available, true) = true);

-- create policy "Public can read venues for menus"
-- on venues for select
-- to anon
-- using (true);

-- create policy "Public can read artists for menus"
-- on artists for select
-- to anon
-- using (true);

-- create policy "Public can submit hospitality orders"
-- on hospitality_order_requests for insert
-- to anon
-- with check (submission_source = 'blacklabelvip-menu');

-- create policy "Public can read active artist party members"
-- on artist_party_members for select
-- to anon
-- using (coalesce(is_active, true) = true);

-- create policy "Public can read submitted member locks"
-- on hospitality_member_orders for select
-- to anon
-- using (true);

-- create policy "Public can create member order locks"
-- on hospitality_member_orders for insert
-- to anon
-- with check (true);

-- create policy "Public can update their member order lock with the order request id"
-- on hospitality_member_orders for update
-- to anon
-- using (true)
-- with check (true);

-- create policy "Public can remove a failed member order lock"
-- on hospitality_member_orders for delete
-- to anon
-- using (true);
