-- ─────────────────────────────────────────────────────────────────────────────
-- track_stop_starts — which stops on the learning track a signed-in student
-- has started, and on which UK day. docs/audit/35-learning-track.md, D7.
--
-- A stop (one skill) starts at the student's first answer in practice they
-- chose for that skill. Free students may start three new stops a London day;
-- paid and school-covered students have no limit (lib/track/dailyPace.ts).
--
-- One row per student and skill: the FIRST start. Answering again at a stop
-- already started writes nothing, so there is no UPDATE path at all.
--
-- `counted` says whether the start used one of the day's free stops. It is
-- false for a paid or covered student, and for a skill the student already had
-- answers on (placement, adaptive practice): those never cost a start. Only
-- counted rows are summed against the limit, so a student whose grant lapses
-- mid-day is not charged for what they started while covered.
--
-- The SERVER writes every row (app/api/track/start, service role): a student
-- who could insert or delete their own rows could reset their own limit. The
-- client may only read its own rows.
--
-- The rows double as D7's marker for "practice from the track", apart from
-- adaptive practice, which never writes here.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists public.track_stop_starts (
  -- The students PK is the auth uid, so auth.uid() = student_id is the
  -- ownership test, as on practice_attempts. ON DELETE CASCADE joins the
  -- account-deletion chain: auth.users -> students -> track_stop_starts.
  student_id  uuid        not null references public.students(id) on delete cascade,
  skill_id    text        not null,
  started_at  timestamptz not null default now(),
  -- The Europe/London calendar day of started_at, worked out by the server
  -- (dailyPace.londonDay). Stored, not derived, so the limit's query is a plain
  -- equality on an indexed column.
  london_day  date        not null,
  counted     boolean     not null,
  primary key (student_id, skill_id)
);

create index if not exists track_stop_starts_student_day
  on public.track_stop_starts (student_id, london_day);

alter table public.track_stop_starts enable row level security;

-- Per command, never FOR ALL (memory: project_security_rls).
drop policy if exists "Students can view own stop starts" on public.track_stop_starts;
create policy "Students can view own stop starts" on public.track_stop_starts
  for select to authenticated using (auth.uid() = student_id);

-- No INSERT, UPDATE or DELETE policy, and no grant either: only the service
-- role writes here. Anonymous has no business here at all.
revoke all on public.track_stop_starts from anon;
revoke insert, update, delete, truncate on public.track_stop_starts from authenticated;

-- ── Verify after applying ────────────────────────────────────────────────────
-- The SQL Editor runs as a superuser, so it cannot prove the policies; check
-- the catalog instead (memory: project_security_rls):
--   select policyname, cmd, roles, qual, with_check
--     from pg_policies where tablename = 'track_stop_starts';
--   select grantee, privilege_type
--     from information_schema.role_table_grants
--    where table_name = 'track_stop_starts' order by 1, 2;
-- Expect one policy (SELECT, to authenticated), no anon grants, and
-- authenticated holding SELECT (plus REFERENCES/TRIGGER) only.
