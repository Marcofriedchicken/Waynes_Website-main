-- Private key/value settings the server keeps up to date by itself,
-- e.g. the Instagram access token that the weekly cron renews.
-- Row level security is on with no policies, so only the service-role key can read or write it.
-- Safe to run more than once.

create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
