-- ─────────────────────────────────────────────────────────────────────────────
-- Let a NUMERIC question insist that its answer be written as a decimal.
--
-- A numeric answer reads a typed fraction as its value, on purpose: a
-- probability of 3/10 is 0.3, and the mark schemes credit either. But where
-- writing the decimal IS the skill — "Write 10⁻² as a decimal" — 1/100 was
-- marked right (review, 2026-12-04, question 1debd2c5). The grader cannot see
-- the wording, so the question declares it, as it already does for a mixed
-- number: requires_fraction_form = 'decimal'.
--
-- Widens the CHECK from 20261110_question_fraction_form.sql, which mirrors
-- FRACTION_FORMS in lib/questions/answerTypes.ts. Safe in either order against
-- the code: no row says 'decimal' until one is set by hand, and code that does
-- not know the value ignores it (the old grader only tests for 'mixed' and
-- 'improper').
--
-- Apply via the Supabase SQL Editor (DDL). Idempotent.
-- ─────────────────────────────────────────────────────────────────────────────

alter table questions
  drop constraint if exists questions_requires_fraction_form_check;

alter table questions
  add constraint questions_requires_fraction_form_check
  check (requires_fraction_form is null
         or requires_fraction_form in ('mixed', 'improper', 'decimal'));

comment on column questions.requires_fraction_form is
  'The form the answer must be written in, where the question insists on one: '
  '''mixed'' or ''improper'' for a fraction answer ("write 7/3 as a mixed number"), '
  '''decimal'' for a numeric one ("write 10⁻² as a decimal" refuses 1/100). '
  'NULL = any form of the right value is accepted, which is nearly the whole bank. '
  'See 20261110_question_fraction_form.sql and 20261204_question_decimal_form.sql.';

-- ── Verify after applying ────────────────────────────────────────────────────
--
-- 1. The CHECK allows the new value. EXPECT the definition to list all three:
--
--      select pg_get_constraintdef(oid) from pg_constraint
--      where conname = 'questions_requires_fraction_form_check';
--
-- 2. And still bites on anything else. EXPECT an error (23514), not a row:
--
--      update questions set requires_fraction_form = 'decimals'
--      where id = (select id from questions limit 1);
