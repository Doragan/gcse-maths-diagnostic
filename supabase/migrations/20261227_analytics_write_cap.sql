-- ─────────────────────────────────────────────────────────────────────────────
-- Cap what the public can write to analytics_events.
--
-- The browser inserts straight into this table with the public key, so anyone
-- could add rows without limit: enough to fill the free database (500 MB) or
-- drown the figures. A limit in the site's own code could be skipped by calling
-- the database directly, so it lives here.
--
--   size         an event larger than any the site sends is dropped
--   per session  1,000 events in 24 hours, so one stuck tab or a replayed
--                request cannot use up everyone's allowance
--   everyone     10,000 events per UTC day. Ordinary traffic is about 1,500
--                (scripts/diagnose-disk-io.sql). It is also about what the daily
--                digest can read 14 days of within its 60 seconds
--
-- Over a limit the row is silently dropped: the page never notices, and the
-- sender learns nothing. The digest says so when the daily cap was reached.
--
-- The site's server (service role) is exempt, so feedback, question reports,
-- payment and email events are always recorded.
--
-- What this does not do: someone who sends 10,000 events still stops the rest of
-- that day's analytics. Limiting by IP address would make that harder, but means
-- using visitors' addresses for analytics too, and the privacy notice
-- says they are only used to protect sign-in and joining a class.
--
-- Safe to run at any time, before or after the code is deployed, and to re-run.
-- To raise the cap, change it in BOTH places marked CAP: here, and
-- ANALYTICS_DAILY_CAP in lib/email/dailyDigestData.ts.
-- ─────────────────────────────────────────────────────────────────────────────

begin;

-- One small row a day. Counting analytics_events itself on every insert would
-- read up to 10,000 rows each time.
create table if not exists public.analytics_daily_writes (
  day    date    primary key,
  events integer not null default 0
);

alter table public.analytics_daily_writes enable row level security;
revoke all on public.analytics_daily_writes from anon, authenticated;
grant select on public.analytics_daily_writes to service_role;

-- SECURITY DEFINER because visitors cannot read either table.
create or replace function public.limit_public_analytics()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  daily_cap   constant integer := 10000;  -- CAP
  session_cap constant integer := 1000;
  today       constant date    := (now() at time zone 'utc')::date;
  written     integer;
begin
  -- A visitor could otherwise date events outside today and falsify past days.
  new.created_at := now();

  if length(new.event) > 100
     or length(new.path) > 500
     or length(new.session_id) > 100
     or octet_length(new.properties::text) > 8192 then
    return null;
  end if;

  -- Checked before counting, so a flood past the cap costs reads, not writes.
  select w.events into written from public.analytics_daily_writes w where w.day = today;
  if written >= daily_cap then
    return null;
  end if;

  if (select count(*) from (
        select 1 from public.analytics_events e
         where e.session_id = new.session_id
           and e.created_at > now() - interval '24 hours'
         limit session_cap
      ) recent) >= session_cap then
    return null;
  end if;

  insert into public.analytics_daily_writes as w (day, events) values (today, 1)
  on conflict (day) do update set events = w.events + 1;

  return new;
end;
$$;

revoke execute on function public.limit_public_analytics() from public, anon, authenticated;

drop trigger if exists limit_public_analytics on public.analytics_events;
create trigger limit_public_analytics
  before insert on public.analytics_events
  for each row
  when (current_user in ('anon', 'authenticated'))
  execute function public.limit_public_analytics();

commit;

-- ── Verify after applying ────────────────────────────────────────────────────
-- 1. The trigger is on. Expect one row, tgenabled = 'O':
--      select tgname, tgenabled from pg_trigger
--       where tgrelid = 'public.analytics_events'::regclass and not tgisinternal;
-- 2. Open any page of the live site, then expect today's row, counting up:
--      select * from public.analytics_daily_writes order by day desc limit 7;
--
-- To undo:
--      drop trigger limit_public_analytics on public.analytics_events;
