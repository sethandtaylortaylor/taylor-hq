-- Null means guided setup has not been finished or skipped.
-- Sign-in sends that household to /setup. Existing household policies cover the update.
alter table public.households
  add column if not exists setup_completed_at timestamptz;

comment on column public.households.setup_completed_at is
  'When the household finished or skipped guided setup. Null opens setup after sign-in.';
