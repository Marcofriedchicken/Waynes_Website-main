-- New special service: Ceramic Coat, priced by vehicle size.
-- XS = Compact/Hatch, Small = Sedan Type, Medium = APV/AUV,
-- Large = SUV/Pick-up, XL = Lifted/Van/L300
-- Safe to run more than once.

insert into public.add_ons (slug, name, price, duration_minutes, active)
select 'ceramic-coat', 'Ceramic Coat', 8000, 480, true
where not exists (select 1 from public.add_ons where slug = 'ceramic-coat');

insert into public.add_on_prices (add_on_id, vehicle_type, price)
select a.id, v.vehicle_type, v.price
from public.add_ons a
cross join (values
  ('Compact/Hatch',    8000),
  ('Sedan Type',       9000),
  ('APV/AUV',         10000),
  ('SUV/Pick-up',     11000),
  ('Lifted/Van/L300', 12000)
) as v(vehicle_type, price)
where a.slug = 'ceramic-coat'
on conflict (add_on_id, vehicle_type) do update set price = excluded.price;
