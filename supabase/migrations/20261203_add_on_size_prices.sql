-- Add-on prices by vehicle size (XS..XL), editable from /admin/pricing.
-- Vehicle sizes: XS = Compact/Hatch, Small = Sedan Type, Medium = APV/AUV,
--                Large = SUV/Pick-up, XL = Lifted/Van/L300
-- Safe to run more than once.

-- 1. Per-size price table (mirrors service_prices)
create table if not exists public.add_on_prices (
  add_on_id uuid not null references public.add_ons(id) on delete cascade,
  vehicle_type text not null,
  price numeric not null default 0,
  primary key (add_on_id, vehicle_type)
);

alter table public.add_on_prices enable row level security;

drop policy if exists "Public can read add-on prices" on public.add_on_prices;
create policy "Public can read add-on prices"
  on public.add_on_prices for select
  using (true);

-- 2. Remove Hydrophobic Treatment from the site (kept in the table, just inactive)
update public.add_ons set active = false where slug = 'hydrophobic-treatment';

-- 3. Rename Deluxe Interior Detail -> Interior Refresh (same ₱500 add-on)
update public.add_ons set name = 'Interior Refresh' where slug = 'deluxe-interior-detail';

-- 4. New add-ons
insert into public.add_ons (slug, name, price, duration_minutes, active)
select 'interior-detail', 'Interior Detail', 4000, 120, true
where not exists (select 1 from public.add_ons where slug = 'interior-detail');

insert into public.add_ons (slug, name, price, duration_minutes, active)
select 'car-ceramic-booster', 'Car Ceramic Booster', 2500, 480, true
where not exists (select 1 from public.add_ons where slug = 'car-ceramic-booster');

-- 5. Size prices from the price sheet
with sheet(slug, xs, s, m, l, xl) as (
  values
    ('water-spot-treatment',  1200, 1300, 1400, 1500, 1600),
    ('headlight-restoration', 1000, 1100, 1200, 1300, 1400),
    ('engine-bay-cleaning',    550,  600,  650,  700,  750),
    ('interior-detail',       4000, 5000, 6000, 7000, 8000),
    ('car-ceramic-booster',   2500, 3000, 3500, 4000, 4500)
),
rows as (
  select a.id as add_on_id, v.vehicle_type, v.price
  from sheet
  join public.add_ons a on a.slug = sheet.slug
  cross join lateral (values
    ('Compact/Hatch',   sheet.xs),
    ('Sedan Type',      sheet.s),
    ('APV/AUV',         sheet.m),
    ('SUV/Pick-up',     sheet.l),
    ('Lifted/Van/L300', sheet.xl)
  ) as v(vehicle_type, price)
)
insert into public.add_on_prices (add_on_id, vehicle_type, price)
select add_on_id, vehicle_type, price from rows
on conflict (add_on_id, vehicle_type) do update set price = excluded.price;

-- Keep the single "starting at" price in add_ons equal to the XS price
update public.add_ons a
set price = p.price
from public.add_on_prices p
where p.add_on_id = a.id and p.vehicle_type = 'Compact/Hatch';
