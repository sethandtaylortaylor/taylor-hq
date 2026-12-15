-- Optional note on a bill. Existing household policies already cover the row.
alter table public.bills add column if not exists notes text;
