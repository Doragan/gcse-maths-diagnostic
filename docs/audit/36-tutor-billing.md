# 36 — Tutor billing, and retiring the founder price

**Status:** BUILT and live, 2026-12-08.

- **B7, founder price retired:** PR #372.
- **B2 to B6, the tutor plan:** PR #374.
  - Migration `20261208_tutor_plan.sql` is applied.
  - The Stripe price and `STRIPE_TUTOR_MONTHLY_PRICE_ID` are set.
- **Not yet done:** the end-to-end purchase test on production, deferred by the reviewer.

What was built differs from the design below in three ways:

- **No remove button for teachers.** Teachers cannot remove a student from a class; only the student can leave. So the dashboard card says "get in touch" rather than "remove a student".
- **No admin usage count.** The weekly count of paying tutors and covered students (§5) is not built.
- **A date on the first payment.** The webhook's tutor branch also sets `paid_until` from the subscription, because Stripe may deliver the first invoice before the checkout event.
**Asked for by the reviewer** during the site presentation review. Step 2 of
that review, the `/for-teachers` rewrite, cannot make tutors an offer until
this exists. The reviewer's decisions so far:

- tutors pay **£4.99 a month**;
- the **founder price on the student exam pass goes** (added the same day).

What the £4.99 buys, and everything below that, is a recommendation waiting
for the reviewer.

## 1. What exists today

Checked against `main` on 2026-12-08.

**Teachers pay nothing, and nothing is for sale to them.**

- The £10 teacher pass is retired. `app/api/stripe/checkout/route.ts`
  returns 410, and `app/dashboard/upgrade/page.tsx` redirects to the
  dashboard.
- Every teacher tool is free: classes, invitations, no-login class sessions,
  marking, feedback sheets and assignments. A teacher can also read the
  mini-exams their students chose to sit.
- **Teachers cannot set a mini-exam.** The teacher view of the runner is a
  preview that records nothing (`components/exam/ExamRunner.tsx`: "Assigning
  mini-exams to a class is coming next"). So every mini-exam today is one the
  student started, and it uses their free one a month.
  **Rule for when assigning is built (reviewer, 2026-12-08): a mini-exam a
  teacher or tutor sets never counts against the student's allowance.** Only a
  self-started one does. The allowance is spent in the `/api/exam/quota` POST,
  so an assigned sitting must not go through that call.

**The way to pay a teacher's students' way already exists.**

- `lib/classGrant.ts` and `student_has_class_grant()` (migration
  `20261027_teacher_grant_arm.sql`) define arm (b) of the class grant.
- Arm (b): a student is premium if they are an active member of a class
  whose owner has `teachers.paid_until > now()`.
- It was built for exactly this: "a TUTOR is self-serve and pays for
  themselves". It is **uncapped**. Every student in every class the teacher
  owns is covered.

**The webhook can only grant a teacher a fixed date.**

- The `checkout.session.completed` teacher branch writes `paid_until =
  TEACHER_PASS_UNTIL` (31 Dec 2026).
- The renewal handler (`invoice.payment_succeeded`) and the cancellation
  handler (`customer.subscription.deleted`) only look at `students`.
- `teachers` has no Stripe customer or subscription columns.
- The portal route looks up the customer on `students` only.

**Measured 2026-12-08, aggregates only:**

- 5 teachers and 2 classes.
- **1** teacher holds an in-date `paid_until`: the legacy pass, to 31 Dec
  2026. It covers **2** students through arm (b).
- **3** students hold a founder-priced exam pass, out of 100 seats.

## 2. The decisions

### B1 — The £4.99 buys the student plan for the tutor's students

Every teacher tool stays free, so the tutor plan has nothing to unlock for
the tutor themself. What it can buy is the paid student features for the
students they teach: drilling one skill or a whole topic, weak-spot sessions,
progress trends, no daily limit on new stops, and unlimited mini-exams. The
students get exactly what a personal subscription gives, through arm (b).

**The offer in one line:** "Free for you. £4.99 a month gives up to 12 of
your students the full student plan."

That line is clear to a tutor. It is also what a tutor's parents care about:
the tutor's fee already covers the app.

*Considered and dropped:* making some tutor tools paid, such as the
per-student page or history. That takes features away from the free teachers
who exist today, and there are only 5 of them, so the plan would sell
withdrawal rather than value.

### B2 — Cap the covered students, but never block a join

Arm (b) is uncapped today. At £4.99, uncapped means:

- **A tutor with 30 students** covers them for 17p each a month, against
  £1.49 each personally.
- **A school teacher can buy it for a whole class**, which undercuts the
  hand-provisioned school grants (doc 20).

**Decided by the reviewer, 2026-12-08: a cap of 12 covered students per paying tutor.** (Recommended 10.)
- At 12 students the tutor pays about 42p a student, under a third of the student price.
- A tutor breaks even against personal plans at 4 students (4 × £1.49 =
  £5.96).
- 12 is a full one-to-one caseload, and a class of 30 is clearly a school's
  business.

How the cap works, keeping the rule `20261027` set (never block a
15-year-old's join to settle a commercial question):

- **Joining always works.** The cap limits who is *covered*, never who can
  be in a class.
- **The first N students to join are covered**, counted across all the
  tutor's classes. Each student counts once, ranked by their earliest active
  `class_memberships.joined_at`.
- **When a covered student leaves, the next one in line is covered
  automatically.** The rank is recomputed on every read and nothing is
  stored.
- **The tutor sees it:** "8 of 12 covered", or "14 students — 12 covered" with
  the two who aren't named, and a line saying how to change that (remove a
  student, or get in touch).

The cap lives in a new column, `teachers.covered_seats`, set by the webhook
when the tutor plan is bought. **Null means uncapped**, which is how the one
legacy pass keeps working until it expires on 31 Dec 2026, unchanged. The
reviewer can give a tutor more seats by hand. A larger tier for sale can come
later if one is ever asked for.

*Alternative:* uncapped. That's simpler, with no ranking in the RPC, and
right if the aim is to get tutors in at any price. It costs the school
pricing a ceiling of £4.99 a month.

### B3 — Monthly subscription only

£4.99 a month, recurring, cancel any time, in the same Stripe account as the
student plans.

- **No annual plan at first.** Tutoring runs by the term and tutors come and
  go. An annual plan can follow if tutors ask for one.
- **No free trial.** The teacher tools are already free to try, and the
  students can try every free feature.
- **Cancelling** ends cover at the end of the paid period. `paid_until` comes
  from the last invoice, as for students. Students fall back to the free tier
  and lose nothing they did: mastery, history and briefings are unaffected.

### B4 — The plumbing

1. **Migration** (applied before the deploy, per the repo rule):
   - `teachers.stripe_customer_id`, `teachers.stripe_subscription_id` and
     `teachers.covered_seats`.
   - These are written by the service role only. Revoke the table's client
     UPDATE and re-grant only the columns a teacher may edit. A column REVOKE
     on its own does nothing (memory: `project_security_rls`).
   - `student_has_class_grant()`: arm (b) gains the rank check, and the
     schools arm stays character for character. Revoke EXECUTE from both
     `anon` and `public`, as before.
2. **`lib/classGrant.ts`, server path:** the same rank check. The two paths
   must agree, which is the whole point of the file. A shared test fixture
   should cover: 12 students, then a 13th, then one of the first twelve leaving.
3. **Checkout:** a new `/api/stripe/tutor-checkout`.
   - Teacher-authenticated; subscription mode; price from
     `STRIPE_TUTOR_MONTHLY_PRICE_ID`; metadata `{ teacher_id, plan:
     'tutor_monthly' }`.
   - The retired `/api/stripe/checkout` stays a 410.
4. **Webhook:**
   - `checkout.session.completed`: the teacher branch splits on
     `metadata.plan`. With `tutor_monthly` it stores the customer and
     subscription ids and `covered_seats = 12`. With no plan it is the legacy
     fixed-date pass, left exactly as it is for any old session still in
     flight.
   - Renewal and cancellation: match the subscription id on `teachers` as
     well as `students`.
   - The existing idempotency (`stripe_events`) covers both tables.
5. **Portal:** look the customer up on `teachers` when the caller is a
   teacher.
6. **One plan table:** `lib/tutorPlan.ts` holds price, period and seat count,
   in the style of `lib/studentPlans.ts`. Every page that prints the price
   reads it from there, so a page and the checkout cannot disagree.

### B5 — Where it is sold

- **`/for-teachers`** (review step 2): the price line in the one-to-one
  section, read from `lib/tutorPlan.ts`.
- **The teacher dashboard, Your students:** a quiet card, "Cover your
  students' practice: £4.99 a month for up to 12". Once bought, it becomes
  the "8 of 12 covered" line and a Manage billing link.
- **Nowhere student-facing.** A student never sees the tutor price.

### B6 — Don't let anyone pay twice

- **A covered student must not be sold a personal plan.** `/student/upgrade`
  and the parent-pay page `/pay/[token]` should say "Your tutor's plan
  already covers this" and show no buy buttons. Check what they do today
  before building: neither appears to read the class grant.
- **A student who already pays personally and then joins a covered class**
  keeps both. That's the union rule in `lib/entitlements.ts`. Show them a
  line on their account page saying they can cancel their own plan, and never
  cancel it for them. A refund is a conversation, as doc 20 §2 already says.

### B7 — Retire the founder price on the exam pass

Decided by the reviewer, 2026-12-08. **The exam pass stays at £9.99**, to 31
July 2027 as now. Only the founder price goes (confirmed by the reviewer,
2026-12-08).

**Remove:**
- the `founder` and `regularPrice` fields on the exam plan, and
  `planPricing` / `seatsLeftLabel` in `lib/studentPlans.ts`;
- `FOUNDER_SEAT_CAP`;
- `founderSeatsUsed` / `founderSeatsLeft` and the counting in
  `lib/founderSeats.ts`. **Keep `STUDENT_EXAM_PASS_UNTIL`**, which the webhook
  needs; move it to `lib/stripePlans.ts`;
- `/api/founder-seats`;
- the founder branch of `priceIdFor` (`STRIPE_STUDENT_EXAM_FOUNDER_PRICE_ID`);
- the seat and strike-through display on `/student/upgrade` and
  `/pay/[token]`.

**Delete `components/FounderUpgradeModal.tsx`** (decided by the reviewer,
2026-12-08).
- It is the only upgrade prompt on the student dashboard, and it advertises
  the £4.99 price.
- The pace limit ("Today's stops are done") and the locked-feature links
  already send free students to the upgrade page at the moment they want
  something, which is the better time to ask.

**Holders and copy:**
- The 3 founder holders keep their passes to 31 July 2027. Nothing revokes
  `paid_until`.
- "Less than a new scientific calculator" still holds at £9.99 (an fx-83 is
  about £13).
- Check the landing page, the parent-pay page and the dashboard modal for any "£4.99" that refers
  to the exam pass. Otherwise the tutor price and the old founder price would
  be the same figure, which would confuse.

**Stripe console** (the reviewer's job): archive the founder price, then
remove the env var after the deploy.

This part has no dependency on the tutor plan, so it can ship first, as a
small PR on its own.

## 3. Data protection

Nothing new about students. The tutor is an adult paying for themselves, and
Stripe is already named in the privacy notice (v1.6). A tutor's students
were already visible to them through the class; payment adds no data flow.
Revisit only if a tutor ever pays *per named student*, which this design
avoids.

## 4. Build order

1. **Retire the founder price (B7).** Small and independent: one PR, plus a
   Stripe console step.
2. **Migration (B4.1).** The reviewer applies it in the SQL editor *before*
   step 3 deploys.
3. **Checkout, webhook, portal, `lib/tutorPlan.ts` and the server grant path
   (B4.2–6),** with the shared rank fixture. Test the webhook in Stripe test
   mode end to end: buy, renew, cancel, and a 13th student.
4. **Surfaces (B5, B6):** the dashboard card, the covered count, and
   upgrade-page suppression.
5. **`/for-teachers` rewrite** (review step 2), now able to state the offer.

**The reviewer's console steps:**
- create the Tutor product and its £4.99 monthly price in Stripe, live and
  test;
- set `STRIPE_TUTOR_MONTHLY_PRICE_ID` in Vercel;
- check the webhook endpoint already sends `invoice.payment_succeeded` and
  `customer.subscription.deleted` (it does for students).

## 5. How we will know

- **Events:** `tutor_checkout_started`, `tutor_conversion` and
  `tutor_cancelled`, plus a weekly count of paying tutors and covered
  students in the admin usage page.
- **The question that matters:** do covered students come back more than
  uncovered ones? Only judge it against the day-2 return baseline (memory:
  `project_retention_baseline`) once there are paying tutors to compare;
  today there are none.

## Open questions for the reviewer

1. ~~**B1:** is "the £4.99 covers your students" the offer?~~ Confirmed by building it (2026-12-08).
2. ~~**B2:** cap at 10, a different number, or uncapped?~~ Decided: 12.
3. ~~**B7:** founder price only, or the exam pass entirely?~~ Decided:
   founder price only; the exam pass stays at £9.99.
4. ~~**B7:** delete `FounderUpgradeModal`, or reword it?~~ Decided: delete.
