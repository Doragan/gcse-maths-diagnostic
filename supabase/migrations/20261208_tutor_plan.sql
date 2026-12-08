-- ─────────────────────────────────────────────────────────────────────────────
-- The tutor plan (docs/audit/36): £4.99 a month covers up to 12 of a tutor's
-- students through arm (b) of the class grant.
--
-- 1. Three columns on `teachers`, written by the Stripe webhook only:
--      stripe_customer_id, stripe_subscription_id  — as on `students`
--      covered_seats — how many of the teacher's students arm (b) covers.
--                      NULL means UNCAPPED, which is how the one legacy
--                      fixed-date pass (to 31 Dec 2026) keeps working unchanged.
--
-- 2. Arm (b) of student_has_class_grant() gains the seat rank. The schools arm
--    is unchanged, character for character.
--
-- ── How the cap works (B2) ──────────────────────────────────────────────────
-- Joining ALWAYS works; the cap limits who is covered, never who can be in a
-- class (the 20261027 rule: never block a 15-year-old's join to settle a
-- commercial question). The first N students to join are covered, counted
-- across all the teacher's classes, each student once, ranked by their EARLIEST
-- active joined_at (ties broken by student id so the order is total). Nothing
-- is stored: the rank is recomputed on every read, so when a covered student
-- leaves, the next in line is covered at once.
--
-- lib/tutorCover.ts implements the same rank for the server path
-- (lib/classGrant.ts) and the tutor's dashboard count. The two MUST agree.
--
-- ── Client privileges ───────────────────────────────────────────────────────
-- Nothing to change. Client UPDATE on `teachers` was revoked at TABLE level in
-- 20260611_lock_sensitive_columns.sql and never re-granted per column, so the
-- new columns are already unwritable by anon and authenticated (a teacher
-- cannot give themselves seats). SELECT stays as it is: "teachers: own row",
-- so a teacher can read their own billing ids, as a student can.
--
-- Blast radius, measured 2026-12-08: one teacher holds an in-date paid_until
-- (the legacy pass), covering 2 students. Their covered_seats is NULL after
-- this, so nobody loses cover.
--
-- Apply via the Supabase SQL Editor BEFORE deploying the code: the webhook
-- writes these columns, and a write to a missing column would fail a payment.
-- Idempotent.
-- ─────────────────────────────────────────────────────────────────────────────

begin;

alter table public.teachers
  add column if not exists stripe_customer_id     text,
  add column if not exists stripe_subscription_id text,
  add column if not exists covered_seats          integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'teachers_covered_seats_nonneg'
  ) then
    alter table public.teachers
      add constraint teachers_covered_seats_nonneg
      check (covered_seats is null or covered_seats >= 0);
  end if;
end $$;

-- Renewal and cancellation find the teacher by subscription id.
create index if not exists teachers_stripe_subscription_id_idx
  on public.teachers (stripe_subscription_id)
  where stripe_subscription_id is not null;

create or replace function public.student_has_class_grant()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    -- (a) the school arm, as it has always been
    exists (
      select 1
      from class_memberships m
      join classes c on c.id = m.class_id
      join schools  s on s.id = c.school_id
      where m.student_id = auth.uid()
        and m.status = 'active'
        and s.granted_until is not null
        and s.granted_until > now()
    )
    or
    -- (b) the teacher arm, now with the seat rank. Only teachers who own a
    -- class this student is an active member of are considered, so the rank
    -- below runs for a handful of teachers at most.
    exists (
      select 1
      from teachers t
      where t.id in (
              select c.teacher_id
              from class_memberships m
              join classes c on c.id = m.class_id
              where m.student_id = auth.uid()
                and m.status = 'active'
            )
        and t.paid_until is not null
        and t.paid_until > now()
        and (
          t.covered_seats is null
          or (
            -- This student's rank among the teacher's students: how many
            -- distinct students joined (any of the teacher's classes) before
            -- them. Covered when fewer than covered_seats are ahead.
            with firsts as (
              select m2.student_id, min(m2.joined_at) as first_joined
              from class_memberships m2
              join classes c2 on c2.id = m2.class_id
              where c2.teacher_id = t.id
                and m2.status = 'active'
              group by m2.student_id
            ),
            me as (
              select first_joined from firsts where student_id = auth.uid()
            )
            select count(*)
            from firsts f, me
            where (f.first_joined, f.student_id) < (me.first_joined, auth.uid())
          ) < t.covered_seats
        )
    );
$$;

-- As in 20261027: CREATE OR REPLACE keeps the existing grants, but say them
-- again, and revoke from `anon` BY NAME — Supabase grants EXECUTE to anon
-- directly, so revoking from PUBLIC alone does not close it.
revoke execute on function public.student_has_class_grant() from public;
revoke execute on function public.student_has_class_grant() from anon;
grant  execute on function public.student_has_class_grant() to authenticated;

commit;

-- ── Verify after applying ────────────────────────────────────────────────────
--
-- The SQL Editor is superuser and auth.uid() is null there, so impersonate.
-- Nothing below writes outside a rolled-back transaction.
--
-- 1. Grants. EXPECT only 'authenticated' (and postgres / service_role), no
--    'PUBLIC' and no 'anon':
--
--      select grantee from information_schema.routine_privileges
--      where routine_schema = 'public' and routine_name = 'student_has_class_grant';
--
-- 2. The legacy pass still covers its 2 students (covered_seats is NULL):
--
--      begin;
--        set local role authenticated;
--        set local request.jwt.claims = '{"sub":"<LEGACY_STUDENT_UUID>"}';
--        select public.student_has_class_grant();   -- EXPECT true
--      rollback;
--
-- 3. The cap bites. Set that teacher's seats to 1 in a transaction: the
--    earlier joiner stays covered, the later one does not.
--
--      begin;
--        update teachers set covered_seats = 1 where id = '<LEGACY_TEACHER_UUID>';
--        set local role authenticated;
--        set local request.jwt.claims = '{"sub":"<EARLIER_JOINER_UUID>"}';
--        select public.student_has_class_grant();   -- EXPECT true
--        set local request.jwt.claims = '{"sub":"<LATER_JOINER_UUID>"}';
--        select public.student_has_class_grant();   -- EXPECT false
--      rollback;
