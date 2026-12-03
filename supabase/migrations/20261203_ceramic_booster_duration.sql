-- Car Ceramic Booster takes 3 hours, not 8. Safe to run more than once.
update public.add_ons set duration_minutes = 180 where slug = 'car-ceramic-booster';
