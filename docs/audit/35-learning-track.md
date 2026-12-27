# 35 — A learning track

**Status:** plan, 2026-11-30; the three kinds of stop, quickfire rounds and the writing list (D3, D9, §6), then the timeplan (§4) and the free/paid split (D7), added the same day. 2026-12-05: the Foundation order drafted for review (`data/tracks/gcseFoundation.ts`, 21 units), and Higher drafted on top of it (`data/tracks/gcseHigher.ts`, 27 units), brought forward from the summer so January measures Higher students too, ready units beside the next stop decided (D2), and the free/paid split decided: a daily pace of three new stops (D7). The drawn map (D1, increment 7) sketched as a course map and a unit view, the same day. 2026-12-15: briefings taken out of first learning (reviewer). They are written for revising, so on a first visit a stop is its opening and practice, with the briefing only as a link. The briefing is the main page when a student comes back to a skill, and the Christmas writing goes on openings, not briefings (D3, §4, §6). The same day the order was reviewed: it stands as drafted, in 21 units, with one ready unit per strand offered beside the next stop, and placement setting where a Higher student starts (D2). 2026-12-27: D10 added, on spaced review and whether mastery can lapse; and §5 read for the first time — three signups in the four weeks since the track went live, so the measure has no sample and the gating problem is acquisition, not the track.
**Follows:** [32 — investigation integration](32-investigation-integration-plan.md), D7
("the long term: a progress track"), which said the increments should not
close this off.
**Asked for by the reviewer**, who pictured it as a video-game tech tree, with
Duolingo as the example from elsewhere.

## The idea

A student picks a course and works along a **track**: one skill, then the
next. Each stop teaches the skill (an investigation, a worked example or a
quickfire round) and then practises it until it is mastered. The briefing,
written for revising, comes back when the student returns to the skill.

The recommendation in one line: **a map to see where you are, a path to
decide what to do next.** The map has the tech-tree look, at the level of
topics. The path is Duolingo's single glowing "next" button.

## 1. What the evidence says

Measured 2026-11-30 unless stated.

### Duolingo moved from a tree to a path

Duolingo replaced its skill tree with a single path for every learner on
1 November 2022 ([their post](https://blog.duolingo.com/new-duolingo-home-screen-design/)).
What the post actually says, which corrects what I first told the reviewer
from memory:

- **The reason given** was that learners were often unsure whether they were
  using the app the "best" way. The post does not claim the tree caused
  cherry-picking or skipped review.
- **The path interleaves** levels from different skills, so new material is
  mixed with older material, and ties this to spaced repetition.
- **Practice is built into the path**, not kept in a separate place.
- **Lessons sit in small units**, each with a guidebook.
- The post does not mention tests for skipping ahead, so this plan does not
  rely on Duolingo for that idea.

The change was unpopular with a vocal group, who wanted to choose their own
order: there was a petition to bring the tree back. **So a single path
answers "what do I do next?", and taking choice away has a cost.** Section 3
keeps both: one stop is recommended, and every stop stays open.

### The skill graph is a dependency graph

`data/skills.ts` has **164 skills and 237 prerequisite links**, written as
true dependencies: what a student needs before a skill, as far as the
reviewer could make it so. **That makes a tech tree the right model**, because
a tech tree *is* a dependency graph.

(An earlier draft of this doc said the opposite: that the links were only a
teaching order. That came from a note I had generalised from three edges
flagged during the iGCSE work, `substitution ← function_machines`,
`translations ← vectors` and the data skills resting on `sampling`. The
reviewer chose to leave those three as they are (2026-10-09). They are worth a
look before the track leans on them, and they say nothing about the other 234.
Corrected 2026-11-30.)

What the graph cannot do is fit on a phone: 164 nodes and 237 links is too
many to draw at the level of skills (D1).

### The teaching content is thin by count, much less so by marks

| course | skills | briefed | investigated |
|---|---|---|---|
| GCSE Foundation | 118 | 25 | 6 |
| GCSE Higher | 159 | 25 | 6 |
| iGCSE Foundation | 110 | 25 | 6 |
| iGCSE Higher | 149 | 25 | 6 |

By exam marks, over the coded GCSE papers (`data/skillExamProfiles.json`):

| tier | marks | on a briefed skill | on an investigated skill |
|---|---|---|---|
| Foundation | 3,829 | 42% | 19% |
| Higher | 4,502 | 33% | 15% |

So most stops would be **practice only**, but the stops that carry the most
marks are the ones with teaching. That is because content was always chosen
by marks. A track makes the gaps visible, and the order of the track times
the marks becomes the obvious list of what to write next.

### The problem a track should solve is coming back

Most students do not come back on a second day: **17 of 103 ever had** a
second active day, and the median is one day (memory:
`project_retention_baseline`, measured 2026-10-18). All the paying students
were in the group that came back.

A track gives a reason to return: a named next stop. **Day-2 return is the
measure this plan is judged by** (§5), not stops completed.

## 2. What exists today

- **The order:** the prerequisite links in `data/skills.ts`, and
  `prerequisiteTreeWithin` in `lib/skills/skillGraph.ts`, which keeps them
  inside one course.
- **The courses:** `data/courses.ts`, four of them, each a list of skills.
- **Topics:** every skill has one of five (Number, Algebra, Ratio and
  Proportion, Shape and Space, Probability and Data). These are too coarse
  for units. Algebra alone is 42 skills.
- **Where a student is:** mastery per skill (`lib/skills/masteryProgress.ts`),
  and `investigation_completions` for finished investigations (doc 32, D3).
- **Where to start:** the placement test (doc 17). Course setup asks for a
  **target grade** and works out the tier from it (`lib/skills/courseSetup.ts`).
  That is the goal a track points at.
- **A reason to come back each week:** the weekly goal (10 questions across
  2 days) and the re-engagement email.
- **Teachers:** class sessions with no pupil logins (doc 29), and board mode
  for a section (doc 34).
- **The paywall:** practice focused on one skill is a **paid** mode. A free
  student who tries it is sent to the upgrade page, and a signed-out one to
  log in (`app/practice/page.tsx`).

## 3. The decisions

### D1 — A map of units, a path of skills

- **The map** shows about 25 **units**, each a short run of related skills
  ("Ratio & proportion", "Linear equations", "Angles"). They are linked as a
  small tech tree that fits on one screen. Each unit shows how much of it is
  mastered.
- **Inside a unit is a path:** five to eight skill stops, each after the
  skills it depends on, with **one stop glowing as next**.
- The map is for seeing where you are. The path is for doing.

A tech tree drawn at the level of skills was considered and rejected only
for its size: 164 nodes do not fit a phone. The map keeps the graph's shape
one level up: one unit leads to another when its skills depend on the
other's.

**The drawn map, sketched** (reviewer asked, 2026-12-05; increment 7). A
mockup drawn from the real Foundation track (21 units, not 25) gave these:

- **Its shape is wide, not deep.** Keeping only the direct links between
  units (a link implied by two others is dropped) leaves 28 links in five
  levels. Calculating opens six units at once, and no unit is more than
  four steps from it. So the map's real job is to show the choice that the
  ready units (D2) already offer, which a list hides.
- **Two zoom levels**, so the whole graph is never on screen at once:
  - **The course map:** each unit marked mastered, next stop, ready to start,
    or "builds on something unfinished". The links are faint until a unit is
    chosen. Then what it builds on and what it opens up light up, and a
    panel names them, with the soft gate's offer ("You could start with X
    first, or go anyway").
  - **The unit view:** the unit's skills as a small tree, with the skills
    from earlier units that feed them drawn above. Each skill says what it
    is waiting on ("Waits on converting FDP") or that it is ready.
- **No new data or rules.** It reads what the track page (increment 2)
  reads: `stopStatus`, `missingPrerequisites` and `readyUnits` in
  `lib/track/track.ts`. Readiness is judged per stop, so a unit's colour
  comes from its first stop not mastered, not from a unit-level rule.
- **Phones do not fit it.** At 375px, a map up to six units wide is not
  readable, which corrects "fits on one screen" above. The proposal: phones
  get the unit view and the list, and the full map is for wider screens.
  Scrolling the map sideways is the alternative, and usually clumsy. Open
  question 6.
- **Higher is wider again** (27 units). The unit view scales; the course
  map needs checking against Higher before it is built.
- **Long links** (Expressions to Rates and growth, three levels down) pass
  behind the units between. They are acceptable only because links stay
  faint until a unit is chosen.

### D2 — The order comes from the graph; the choices it leaves are written down

Within a course, any order that puts every skill after its prerequisites is
a valid order. The graph decides the most important part: nothing comes
before what it depends on.

Where two skills do not depend on each other, the graph leaves a choice, and
so does grouping skills into units. **Those choices are written down per
course**, so the reviewer can see and change them, and are not left to
whatever order a sort happens to produce. A test holds every course's
sequence to the graph: no skill before its prerequisites.

**Soft gates, using the graph.** Every stop is open, and only one is
recommended. A Year 11 student revising has to be able to go straight to a
gap. But when a student opens a stop whose prerequisites are not yet
mastered, the stop says which, and offers them first. That is the advice a
tech tree gives by locking, without the lock. It is not a lock, because
mastery is an estimate: a student may well know a skill the app has never
seen them answer.

**Ready units beside the next stop** (reviewer, 2026-12-05). The track page
shows the one glowing next stop and, beside it, **the other units that are
ready**, offered as "or start one of these". The rule is per stop, not per
unit: a unit is ready when its first stop not yet mastered has every direct
prerequisite inside the course mastered (a prerequisite with no published
question yet cannot be mastered, so it does not block). Unit-level readiness would hide
whole units behind one unmastered skill they never use. The glowing stop's
own unit is left out, and so is any stop with no published question yet,
which is never glowed or offered (`readyUnits` in `lib/track/track.ts`).
**One unit per strand** (reviewer, 2026-12-15): the offer is the first ready
unit in each strand, and none from the glowing stop's own strand, so at most
four. A unit's strand is the topic most of its skills have in
`data/skills.ts` (Number, Algebra, Ratio and Proportion, Shape and Space,
Probability and Data). The rule before it took the next three ready units in
track order. It offered only the units just ahead, though after the first
unit thirteen were open. Many units do not depend on each other (in the Foundation
draft, five of the fourteen units after the first seven rest only on
Calculating or Expressions, and any of them can come next), so the single line in the data is a recommendation, not the
only way through. This answers Duolingo's criticism (§1) without a second
recommendation.

**The placement test already starts the track.** Placement answers set
starting statuses through `studentMastery` (`placementPriors` in
`lib/skills/masteryEngine.ts`): a right answer marks the skill and all its
prerequisites mastered. The track reads the same mastery, so a placed
student's stops are already ticked and the glow starts at their first stop
not mastered. Placement asks ten questions, so it unlocks chains, not whole
units; unlocking a whole unit is D4's checkpoint at the start of a unit.

### D3 — What happens at a stop: three kinds, matched to the skill

Every stop ends the same way: **practice** until mastered. What comes first
depends on what kind of skill it is (reviewer, 2026-11-30):

| kind of skill | the stop opens with | examples |
|---|---|---|
| an **idea to discover** | an **investigation** | ratio, Pythagoras, adding fractions |
| a **procedure** of several steps | a **worked example, then a faded one**: the blocks the linear-equations investigation already uses | constructions, bearings, compound areas, frequency trees |
| a **fact or a quick step** | a **quickfire round** (D9) | coordinates, rounding, primes, angle facts, parts of a circle |

§6 sorts every Foundation skill into these. **Most stops need no
investigation**, which is what makes the writing finite.

A stop with only practice, before its opening exists, is still a real stop.
It shows fewer steps and does not apologise. A skill counts as done by the
same mastery rule used everywhere else, so the track never invents its own
idea of "done".

**The briefing is for revising, not for learning a skill the first time**
(reviewer, 2026-12-15). A briefing is written for a student about to sit a
paper: how to spot the skill, the steps and the traps. That suits someone
coming back to a skill, not someone meeting it. `lib/skills/skillEntry.ts`
already reasons this way when it sends a stuck student to the investigation
before the briefing. So:

- **On a first visit** a stop is its opening, then practice. The briefing is
  a quiet "before the exam" link, never the stop's teaching.
- **When a student comes back** to a skill, the briefing is the main page:
  at review stops (D5), when a checkpoint points back (D4), and from
  `/skills` for a student revising on their own.
- **A skill with a briefing but no opening** is a practice-only stop until
  its opening is written, with the briefing as that link. A practice-only
  stop is honest about what it is. A revision page standing in for the
  teaching is not.

### D4 — Units end in a checkpoint

At the end of each unit there is a short set of mixed, exam-style questions,
including synthesis questions that need two skills at once (about a fifth of
the marks on a paper; memory: `project_synthesis_share_recount`). Passing it
completes the unit.

The same checkpoint at the **start** of a unit lets a strong student skip
it. Unlike in §1, this idea is ours, not Duolingo's.

Because the links are dependencies, a checkpoint can also **point back**.
A slip on one skill sends the student to the prerequisites the graph says
that skill rests on, with any not yet mastered offered first. The mastery
engine already reads the graph the other way: a correct answer gives the
skill's prerequisites some credit (`applyPrerequisiteCredit`).

### D5 — Review stops

Every few stops, the path adds a **review stop**: a short mixed set from
earlier units, weighted towards skills whose mastery has gone stale. This
does in a GCSE course what Duolingo's interleaving does in a language one.
It is also the "delayed check" idea from the pedagogy list (2026-11-27).

**What "stale" means, and whether a mastered skill can stop being mastered,
is D10.**

### D6 — Where a student starts, and who steers

- **A student on their own** starts where the placement test puts them, on
  the course and tier their target grade gives.
- **A teacher can point the path.** "My class is on ratio this week" moves
  the glowing stop for the whole class. This fits class sessions, and needs
  no pupil logins, which matters for the trust that takes two months to
  approve one (memory: `project_trust_conversation`).

### D7 — Free and paid: free goes at a pace, paid as fast as it likes

**Decided by the reviewer, 2026-12-05.** This replaces the 2026-11-30
recommendation ("free follows the path, paid goes anywhere"). That split
limited **where** a free student could practise. This one limits **how fast**
they start new stops, and leaves them free to choose where. The reviewer was
happy to change today's rules for it.

**What is paid today** (`lib/studentPlans.ts`, `lib/entitlements.ts`):
drilling any single skill or topic, weak-spot sessions, progress trends, and
unlimited mini-exams (free students get one a month,
`FREE_MINI_EXAMS_PER_MONTH`). Free students get adaptive practice, every
briefing and investigation, and placement. The plans are £1.49 a month,
£11.99 a year, or the Exam Season 2027 pass, £4.99 for the first 100
founders and £9.99 after, running to 31 July 2027. A class whose school has
a grant gets everything paid. **Prices do not change.**

**The rule: a free student can start three new stops a day** (a UK day,
Europe/London). Paid students have no limit.

- **A stop** is one skill on the track (D3): its opening, then practice
  until mastered, with its briefing as a link.
- **A stop is started by its first practice answer given from the track.**
  None of these start one, so none of them count:
  - opening its investigation or briefing: teaching stays free and
    unlimited;
  - answering again at a stop already started: nobody is cut off mid-skill;
  - a stop placement ticked;
  - adaptive practice, where the app chooses the skill. It stays free and
    unlimited, as today. Counting it would spend a student's allowance
    without them seeing it.
- **From the first day.** "Today's stops are done. Tomorrow: Simplifying
  Ratio" is the reason to come back on day 2, which is what this plan is
  judged by (§5), and day one is when it is needed most. An unlimited first
  day was considered and dropped: it invites a binge of stops opened and few
  mastered.
- **Signed out:** the same pace, then asked to sign in to carry on. The count
  needs an account, and a signed-in student can get the re-engagement email.
- **Class sessions are never limited.** Pupils there have no logins (doc 29),
  so a per-student count cannot apply. The limit keys on the entitled
  context (paid student, class grant, live class session), not on the student
  row alone.

**The split:**

| | free | paid |
|---|---|---|
| The whole track, the map, "next stop" and the ready units (D2) | ✓ | ✓ |
| All teaching: investigations, briefings, worked examples | ✓ | ✓ |
| Practice at **any** stop, in any order | ✓ three new stops a day | ✓ no limit |
| Practice at a stop already started | ✓ | ✓ |
| Adaptive practice | ✓ | ✓ |
| **Exam route:** the track re-ordered by marks to gain (the student's weak skills × their exam marks, `data/skillExamProfiles.json`) | – | ✓ new |
| Review stops built from the student's own weak and stale skills (D5) | – | ✓ today's "weak spots" |
| Unit checkpoints (D4) | one a month: today's mini-exam limit | unlimited |
| Progress over time | – | ✓ |

Quickfire rounds (D9) are practice at a stop, so they follow the same rule.
Whether review rounds get a free daily allowance is for when they are built.

**What changes for free students:** drilling one chosen skill is paid today.
Under this rule a free student can practise any stop, three new ones a day.
Paid sells speed and the student's own route instead.

**Why this line:**
- **The free tier must be usable, and must include what is measured.**
  Under today's rules a free student's next stop ended at the paywall at the
  practice step (`app/practice/page.tsx` sends free students to the upgrade
  page), so the track would have measured the paywall.
- **A daily pace, not a weekly allowance.** A weekly allowance is spent on
  the first day and then leaves six days with no reason to come back.
- **The teaching stays free.** It is what brings outside traffic (the
  Reddit day landed on an investigation; doc 32), and an explanation behind a
  lock reads as mean.
- **The paid features are what a student short of time wants:** no limit,
  the Exam route ("the shortest way to more marks, in your order"), their own
  weak spots. The Exam Season pass becomes "the whole track, as fast as you
  like, until your exams".
- **Paid still stands apart from adaptive practice,** which cannot be pointed
  at a stop.

**How fast that is.** A stop is mastered after 3 right in a row, or 4 of the
last 5, so it takes 3 to 8 questions and its teaching, about 10 to 20
minutes. Three stops are 30 to 60 minutes. The whole track at three new stops
a day, before placement ticks anything off:

| comes | Foundation (118) | Higher (159) |
|---|---|---|
| every day | 40 days, ~6 weeks | 53 days, ~8 weeks |
| 5 days a week | ~8 weeks | ~11 weeks |
| 2 days a week (the weekly goal) | ~20 weeks | ~27 weeks |

Year 10 from September never feels it. Year 11 from January has about 19
weeks to mid-May: twice a week covers Foundation, just, but not Higher. That
gap is what the exam pass is for. **Three is a starting figure, not a
measured one.** At two a day, Higher every day takes 80 days. Lower it only
if almost nobody ever reaches the limit.

**Launch with the track, then hold it.** The rule goes live with increment 2
and does not change during January's measurement (§4). The measurement then
reads the track and its pace together. With a few dozen students it could
not separate them anyway; what would spoil it is changing the rule halfway.

**How it is built** (2026-12-05, with increment 2):

- **"Practice from the track" is one-skill practice, wherever it starts**: the
  track, a briefing's Practise button, the dashboard's ▶ on a skill. All of
  them go to `/practice?skillId=`, which is the only way to point practice at
  one skill. Choosing a topic and weak-spot sessions stay paid.
- **The count** is a small table, `track_stop_starts` (one row per student
  and skill, with its London day and whether it `counted`). Only the server
  writes it (`app/api/track/start`), so a student cannot reset it. The rule is
  pure and clock-injected (`lib/track/dailyPace.ts`), on the pattern of
  `lib/exam/monthlyQuota.ts`.
- **What never costs a start**: a skill already started; a skill the student
  already has answers on, from placement or adaptive practice (decided
  2026-12-05: charging to carry on with something begun reads as a penalty);
  any start by a paid or covered student. Those are recorded with `counted`
  false, so a grant that lapses mid-day charges nothing for what it covered.
- **Checked on the way in, recorded at the first answer.** `/practice` asks
  before the session starts and, when the day is spent, says so without a
  dead end: started skills and Auto stay open, with "Go unlimited" or "Sign
  in to carry on". The start is written just before the first answer is
  saved, because an answer already saved would make the skill look begun.
  Several tabs opened at once can buy a stop or two over three; each skill
  still has one row.
- **Signed out**, the same rule runs on the browser's own storage: not
  enforceable, and it doesn't need to be.
- **It fails open.** If the server cannot answer, the student practises.
  Wrongly letting one more skill through costs nothing; wrongly locking a
  student out is the bug they would feel.
- **Events:** `track_stop_started` (skill, counted, signed in),
  `track_pace_blocked` (shown, a load event), `track_pace_upgrade_click`.

**Measured alongside day-2 return:** how often a free student reaches the
limit, how often a track stop leads to the upgrade page, and who pays after.
Read them as counts: there will be very few.

### D8 — The game layer waits

The weekly goal already exists. Leagues, gems and lives wait until the track
itself has been measured. They are expensive, and the evidence that they
help 14 to 16-year-olds revising for an exam is weaker than the evidence for
"there is one obvious next thing".

### D9 — Quickfire rounds, for facts and quick steps

Suggested by the reviewer (2026-11-30) for skills that are recall, not an
idea: coordinates, rounding, angle facts.

**A round:**
- Ten questions, about two minutes, each marked as it is answered.
- **Whatever was missed comes back at the end of the round.** That is where
  most of the benefit of retrieval practice comes from.
- The answer form suits the skill: type a number; **tap a point on a grid**
  (coordinates; `GridCanvas` already takes taps, as straight-lines §3 uses);
  or pick one of four (names of shapes, parts of a circle).
- A time and a personal best, but **no countdown by default**: time pressure
  makes maths anxiety worse for some students. Racing the clock can be an
  option.

**The questions have to be written.** Measured 2026-11-30, the bank has
**one or two** short published questions for most recall skills
(coordinates 1, rounding 1, significant figures 1, factors and multiples 1),
and **none** for parts of a circle or the properties of 2D shapes. Each draws
fresh numbers, but a round of ten from one question is the same question ten
times. So each quickfire skill needs **four to six kinds of short question**.
For coordinates:
- "Tap (3, −2)";
- "What are the coordinates of A?";
- "Which point is on the x-axis?";
- "Move A 3 left: where is it now?"

They go **in the bank, marked as quickfire**. The verification harness,
traps and misconception tags then work on them as on every other question,
and the student's own practice can draw on them too. About 25 skills at
about five each is **roughly 125 short questions**: each far cheaper to write
and review than a section of an investigation.

**How a round counts towards mastery: open, the reviewer's call.** Ten quick,
easy answers would fill the mastery engine's five-answer window on their own,
and call a skill mastered too soon. Two ways:
1. **A round counts as one piece of evidence:** say 9 out of 10 is one
   correct answer. Recommended: "mastered" keeps one meaning.
2. **A separate fluency score**, shown beside mastery and never mixed into it.

**Quickfire also does three other jobs:**
- **Review stops (D5)** are a mixed quickfire round from earlier units: the
  same component, different questions.
- **A class starter:** a round in board mode (doc 34) is the starter teachers
  already run with mini-whiteboards.
- **A daily habit:** two minutes is the short session that gives a reason to
  come back on day 2, which is what this whole plan is judged by (§5).

### D10 — Spaced review: what "stale" means, and whether mastery lapses

D5 says review stops are weighted towards skills "whose mastery has gone
stale". There is nothing behind that word today, so this section says what
would have to exist, and names the one decision it turns on.

**What exists.** `masteryEngine` is **count-based, not calendar-based**: the
last five attempts, four of five to be mastered. Timestamps order that
window; they never decay it. A skill mastered in September reads exactly the
same in May. **Nothing in the codebase decays anything a student knows** —
the staleness that does exist is about accounts, sessions and stored keys.

**The read is cheap.** `practice_attempts.attempted_at` is already there, so
"when did this student last answer this skill, and last answer it correctly"
is a query, not a migration. `lib/skills/progressSeries.ts` already replays
mastery as of a past boundary, and `weeklyGoal.ts` is the pattern for a pure
clock-injected function a cron can read. **No new columns.**

**The decision: can mastery lapse?** Three shapes. All three space the review
out; only shapes 2 and 3 give a skill a **due date the student can see**,
which is what spaced repetition usually means.

1. **Mastery is permanent; review only reorders.** A review stop picks the
   mastered skills the student has gone longest without, oldest first. The map
   never un-ticks. Nothing in the engine changes — it is an ordering over a
   list we already build. It leaves the recommended answer to D9's open
   question ("mastered keeps one meaning") intact, and every teacher surface
   keeps meaning what it means. **Recommended for January.**
2. **Mastery lapses.** A mastered skill untouched for N weeks drops back to a
   review state. Genuinely spaced, and in February it could tell a Year 11
   student something true that nothing else on the site tells them: that what
   they learned in October has gone. The cost is that a tick un-ticks itself,
   which is the part students find demoralising — and **every surface that
   reads mastery changes meaning at once**: the dashboard count, progress over
   time (which would then dip for not practising, not only for answering
   wrongly), the teacher's class view, and the weak-spot session.
3. **A `due` marking beside `mastered`.** The status never moves backwards; a
   skill can be mastered *and* overdue, and the track can mark it as worth a
   review. One derived field, no change to the engine, and no other surface
   has to read it unless it wants to. This is shape 2's usefulness without
   shape 2's blast radius.

**What an interval would be.** We have no evidence of our own, and should not
pretend to precision: the published intervals (a day, a week, a month) are for
single facts, and a GCSE skill is not a fact. A defensible first cut is **two
weeks after mastery, then six after a passed review**, compressed as the exam
approaches — there is no point scheduling a review for July. Revisit once
review stops have produced data.

**Not during the measurement.** None of this should land inside January's four
weeks (§4, §5). Day-2 return is what the track is judged by, and changing what
mastery displays would confound it.

**Where it sits.** This adds **no new increment**: it is the decision
increment 6 (review stops) has to take before it can be built. Shape 1 is a
few hours on top of the review-stop component; shapes 2 and 3 need their own
pass over every surface that reads mastery.

## 4. Increments, in order

1. **"Next stop."** At the end of every investigation, briefing and practice
   set, offer the next skill in the course's order, by name. This needs only
   a first sequence per course (D2), and nothing in the database.
2. **A plain track page per course.** Units and their stops, each shown as
   not started, in progress or mastered from existing data, with one stop
   glowing as next, and the other units that are ready beside it (D2). It
   starts where placement puts the student. Text and ticks, no drawn map.
   It goes live with the daily pace for free students (D7).
3. **Measure** (§5) for about four weeks before going further.
4. **Quickfire rounds** (D9): the round component, and questions for the
   first few recall skills on the most-used path.
5. **Checkpoints** at the end and start of each unit (D4).
6. **Review stops** (D5), built from quickfire rounds.
7. **The drawn map** (D1): the course map of units and the unit view of
   skills, sketched 2026-12-05. It sits on the track page's data and rules,
   so it is a layer on increment 2, not a rework of it.
8. **A teacher pointing the path** (D6), once a real class has used a class
   session.

Writing carries on alongside, in the order §6 sets out.

**One opening needs building, not just writing: the worked-example stop**
(D3). The worked example, then a faded one, uses blocks the linear-equations
investigation already has. But nothing yet puts those blocks on a page of
their own as a stop's opening. It is the opening every procedure skill
needs: time calculations, simple charts, constructions, bearings, compound
areas, frequency trees. It is days of work, done over the Christmas break
with the first of those openings.

### The timeplan

Set by the school year more than by the code: mocks in December and
January, Year 11 revision peaking from February to May, the 2027 exams from
mid-May, and new Year 10s from September. Anything live by January gets a
whole revision season to be measured on. It assumes **about one
investigation a week**, at the reviewer's pace of review.

| when | what | why then |
|---|---|---|
| **December, weeks 1–3** | Draft the Foundation units and order, for the reviewer to edit (D2). Increments 1 and 2: "next stop" and the plain track page, with their events, and the daily pace (D7). | Live before the Christmas break, so January measures real use. |
| **Christmas break** | Openings for the eight top-mark skills with no teaching, and the worked-example stop they need (§6). Not briefings: those are for revising (D3). | Traffic is thin and noisy: a window for writing, not for measuring. |
| **January** | Four weeks of measurement (increment 3). Quickfire rounds and the first recall skills' questions (increment 4). | Mocks and the start of revision bring the students. |
| **February–March** | The Ratio and Proportion path finished (reverse percentage, growth and decay, inverse proportion), with its checkpoint (5); review stops (6); then the algebra spine. | Peak revision. Finished paths and short review rounds are what revising students use. |
| **April–mid-May** | **No big changes to the interface.** Writing and fixes only. | Nothing should move under students in the weeks before their exams. |
| **June–August** | The drawn map (7), a teacher pointing the path (8), Higher's own start (a first draft of its order was brought forward to December). | Ready for September's Year 10s, the track's from-the-beginning audience. |

**The risk is the writing, not the building.** Each increment is days of
work. The 18 investigations (§6) run to the summer at one a week, so by May
the track will be complete on two or three paths and practice-only
elsewhere. That is fine if the track page says so honestly.

## 5. How we will know

- **Day-2 return**, before and after increment 1, by the same method as
  `project_retention_baseline`, so the series stays comparable.
- **"Next stop" clicked**, as a share of the times it was shown.
- **Stops started per active student per week.**
- **Caveat:** outside traffic is thin and lumpy: one Reddit day (7 November)
  brought 29 of the 44 outside investigation visits in eight weeks (doc 32).
  Read changes over weeks, not days, and say how few students are behind
  each figure.

**How to read them** (2026-12-06): `npx tsx scripts/track-measures.ts
--exclude=<your own student ids>` prints all three by week, Monday to Sunday
UTC, with the rules in `lib/track/measures.ts`. It leaves out demo-seed
students, and the maintainer's own visits by the daily digest's rules. "Next
stop" counts visits, not events. Stops started counts signed-in students'
rows in `track_stop_starts`, and visitors' starts from their events.

**The baseline, and what it can bear.** Day-2 return for the seven complete
signup weeks before the track (5 October to 22 November) is **4 of 22
(18%)**. That is about three signups a week. Four weeks after it will add
about a dozen, and at that size a change from 18% to 30% is within chance. So
day-2 return is the figure to keep recording, not the one to decide on in
January. "Next stop" followed and stops started per active student count
every visit and every student, so they are the ones to read first. On
6 December no real visitor had yet seen the "next stop" card: every event so
far was the maintainer's own testing.

**The first reading, 27 December 2026.** Three weeks after the track went
live, from `scripts/track-measures.ts` and the events behind `human_signal`
and `investigation_leave`.

| figure | reading |
|---|---|
| Day-2 return, before the track | 4 of 23 (17%) over the 8 complete weeks to 29 November — the baseline's 7 weeks plus one, which added a signup and no return |
| Day-2 return, since | **0 of 1**, one complete week |
| "Next stop" shown | 1,040 sessions, of which **15 human** |
| "Next stop" followed | **0 of those 15**; 1 non-human session |
| Stops started | 4 in the live week, then 0, 0, 0 |
| Human visits, weeks of 30 Nov to 21 Dec | 2, 15, 48, 27 — of 379, 796, 1,038, 881 sessions |

**The measurement has no sample.** Signups by week since October run 11, 2,
1, 0, 4, 2, 2, 1, 2, 1, 0, 0: the first week is most of the quarter, and the
last two are nil. §5 assumed about three signups a week, so four weeks would
add about a dozen; they added **three**. Day-2 return cannot move on a
denominator of one, so waiting out the fourth week settles nothing. This is
not the track failing its measure — it is **acquisition**, upstream of
anything increments 4 to 8 would change.

**What this reading cannot say.** Whether the card works: 0 of 15 humans
followed it, which is not nothing but is not evidence either, and the other
1,025 sessions shown it were crawlers. Whether the track moves day-2 return:
one week. Whether the daily pace bites: one session has ever been told it
was used up.

**What it does say: the teaching holds attention.** Of 19 human sessions that
left an investigation in December — median **77 seconds** on the page
(longest 15½ minutes), median **max scroll 100%**, **15 of 19 interacted**,
none flagged automated, 4 of 19 on a phone — spread over eight skills
(function machines 6, substitution 4, straight-line graphs 2, indices 2,
standard form 2, inverse proportion, fractional indices, ratio). So the few
who arrive at an investigation use it properly.

**Read that 19 as an upper bound.** `human_signal` separates a person from a
crawler, not the maintainer from a stranger. `track-measures.ts` leaves the
maintainer's own traffic out by the digest's rules; the ad-hoc event read
behind the leave figures did not, and the December review rounds touched
function machines and substitution.

## 6. What to write, for Foundation

Every Foundation skill sorted into the three kinds of stop (D3), measured
against the marks on the coded GCSE Foundation papers (3,753 marks over
118 skills, `data/skillExamProfiles.json`, 2026-11-30). **The sort is
judgement, not measurement**: a draft for the reviewer to argue with.
Investigations are grouped by the idea they teach, so one can cover several
skills.

### Every Foundation skill, by unit (decided 2026-12-15)

The reviewer approved this sort on 2026-12-15. It names every skill, where
the groups below gave only examples. It settles the 29 skills they never
named and three that two groups both claimed (converting measurements, mode
and range all go to their lesson). Simplifying ratio becomes quickfire: the
ratio investigation leaves it out. ✓ marks a lesson already built. Marks are
from the coded Foundation papers as they stood on 2026-12-15 (4,966 marks),
so they differ from the 3,753 used in the groups below.

| kind | skills | marks |
|---|---|---|
| interactive lesson | 49 (10 built) | 2,522 (51%) |
| quickfire | 25 | 1,069 (22%) |
| borderline | 17 | 830 (17%) |
| worked example | 27 | 545 (11%) |

**Borderline skills are worked examples by default.** A skill becomes a
lesson only if its wrong answers show a mistake that keeps recurring. The
first read, on 2026-12-15, was too thin to move any. No borderline skill had
more than 7 students who answered again after a wrong answer, and the attempts
almost never carried a misconception tag. The highest wrong-answer rates
were standard form (64% of 45 answers, 20 students) and volume of a prism
(47% of 60, 42 students). Read it again once the track brings more students.

**Standard form has both (2026-12-22).** The worked example teaches the steps,
and nothing on the site said what standard form is, or taught adding and
ordering in it. So a five-section lesson now opens the skill, and hands on to
the worked example on its last page. A wrong answer opens the section on it,
except for dividing and questions set in a context, which only the worked
example covers and which open that instead (`entryForSkills`). It is the only
skill with both: `workedExample.test.ts` names it, so a second is a decision.

| # | unit | interactive lesson | worked example | quickfire | borderline |
|---|---|---|---|---|---|
| 1 | Calculating | Indices | — | Simple Arithmetic, Decimals, Rounding, Significant Figures, Estimating | Time Calculations |
| 2 | Fractions | Adding and Subtracting Fractions | — | Irregular and Improper Fractions | Fractions of Amounts, Simplifying Fractions, Multiplying Fractions, Dividing Fractions |
| 3 | Fractions, decimals and percentages | — | Exact Calculations | Converting Fractions to Decimals, Converting Decimals to Fractions, Fractions Decimals and Percentages, Reciprocals | — |
| 4 | Ratio, proportion and percentages | Proportion ✓, Ratio ✓, Percentage Change ✓, Reverse Percentage ✓ | — | Simplifying Ratio | — |
| 5 | Expressions | Function Machines ✓, Substitution, Forming Expressions and Formulae, Expanding Brackets, Factorising | — | Equations and Identities | Simplifying Expressions |
| 6 | Rates and growth | Converting Measurements, Compound Units ✓, Inverse Proportion ✓, Growth and Decay ✓ | Direct Proportion | — | — |
| 7 | Equations and sequences | Solving Linear Equations ✓, Sequences, Finding the nth Term, Simultaneous Equations | Rearranging Formulae (Changing the Subject) | — | Inequalities |
| 8 | Angles and shapes | Angles in Polygons, Exterior Angles | — | Properties of 2D Shapes, Angles on Lines and Circles, Alternate and Corresponding Angles | — |
| 9 | Collecting data and charts | — | Gathering and Organising Data, Simple Charts, Pie Charts, Frequency Diagrams, Time Series | Sampling | — |
| 10 | Factors and powers | Simplifying Indices | — | Factors and Multiples | Prime Factor Decomposition, Highest Common Factor, Lowest Common Multiple, Standard Form |
| 11 | Perimeter and area | Areas of Triangles, Area of Parallelograms, Area of a Trapezium | — | — | Lengths and Perimeters, Areas of Squares and Rectangles |
| 12 | Averages and spread | Mode, Median, Mean, Range | Grouped Frequency Tables | — | Scatter Graphs |
| 13 | Straight-line graphs | Plotting Straight Line Graphs, Understanding Straight Line Graphs ✓, Kinematic Graphs | — | Coordinates, Sketching Functions | — |
| 14 | Probability | Calculating Simple Probability, Expected Outcomes, Relative Frequency | Frequency Trees | Mutually Exclusive Events | — |
| 15 | Pythagoras, similarity and trigonometry | Pythagoras' Theorem, Congruence and Similarity, Area and Volume Scale Factors, Trigonometry (Missing Sides), Trigonometry (Missing Angles) | — | Exact Trigonometric Values | — |
| 16 | Combined events | Combined Events, Probability Spaces, Tree Diagrams | Systematic Listing | — | — |
| 17 | Circles and compound shapes | Circumference of a Circle, Area of a Circle, Sector Calculations | Areas of Compound Shapes | Parts of a Circle | — |
| 18 | Quadratics | Expanding Double Brackets, Factorising Quadratics, Difference of Two Squares | Solving Quadratic Equations (Factorising), Solving Quadratic Equations (Quadratic Equation) | — | Quadratic Functions |
| 19 | Transformations | — | Reflections, Rotations, Translations | Symmetry (Line and Rotational), Vectors | Enlargements |
| 20 | 3D shapes, volume and surface area | — | Volume of a Pyramid and Cone, Volume of a Sphere, Surface Area of a Cylinder, Surface Area of a Sphere, Surface Area of a Cone | Properties of 3D Solids | Volume of a Prism |
| 21 | Drawing and measuring | — | Measuring Lines and Angles, Bearings, Constructions, Loci, Plans and Elevations | — | — |

The groups below are the first sort, kept for their reasoning.

### An idea to discover: 24 investigations, 48 skills, 48% of the marks

**Built (6):** straight lines (with plotting), percentage change, compound
units (with distance–time graphs), ratio (with simplifying ratio),
proportion, linear equations.

**To write (18):**

| investigation | skills | the idea |
|---|---|---|
| index laws | indices, simplifying indices | multiply powers of 2 and count the 2s: you add the indices |
| adding fractions | adding and subtracting fractions | why ½ + ⅓ is not ⅖ |
| area and volume units | converting measurements | 1 m² is 10,000 cm², not 100 |
| the area model | expanding brackets, factorising, double brackets, factorising quadratics | the grid method *is* the expansion, and factorising runs it backwards |
| simultaneous equations | simultaneous equations | the solution is where two lines cross |
| sequences | sequences, the nth term | the number in front of n is the common difference |
| inverse proportion | inverse proportion | more workers, less time: the product stays fixed |
| growth and decay | growth and decay | repeated multiplying, not adding |
| reverse percentage | reverse percentage | 20% off the sale price does not get back to the original |
| angles in polygons | angles in polygons, exterior angles | split into triangles; walk round and turn 360° |
| similarity | congruence and similarity, area and volume scale factors | double the sides, four times the area |
| area by rearranging | triangles, parallelograms, trapezia | each is half of, or rearranges into, a rectangle |
| circles | circumference, area of a circle, sectors | measure circles, and π appears |
| Pythagoras | Pythagoras | the squares on the sides, and why only a right angle |
| trigonometry | missing sides, missing angles | the same ratio in every similar right-angled triangle |
| averages | mean, median, mode, range | what one outlier does to the mean, and does not do to the median |
| probability | simple probability, relative frequency, expected outcomes | experiments settle towards the theory |
| tree diagrams | tree diagrams, combined events, sample spaces | why you multiply along a branch |

### Borderline: 13, covering 17% of the marks

Each has a real misconception, but a worked example with a spot-the-mistake
block may serve as well. **Decide by the wrong-answer data:** a skill whose
mistakes keep recurring in practice earns an investigation.

- **Fractions:** fractions of amounts, equivalent fractions, multiplying and
  dividing fractions.
- **Number:** standard form, time calculations (2.5 hours is not 2 h 50),
  HCF and LCM (with prime factors).
- **Algebra and graphs:** like terms (3a + 2b is not 5ab), inequalities,
  quadratic graphs.
- **Shape and data:** area against perimeter, volume of a prism, enlargement,
  correlation.

### No investigation: 52 skills, 35% of the marks

About **25 are quickfire** (D9): coordinates, rounding, significant figures,
simple arithmetic, factors and multiples, primes, fraction–decimal–percentage
conversions, reciprocals, metric conversions, parts of a circle, properties
of shapes, angle facts, mode and range, symmetry and the like.

The rest are **procedures of several steps**, which drills do not teach and
worked-then-faded examples do: constructions, loci, bearings, compound
areas, surface areas, grouped frequency tables, plans and elevations,
systematic listing, frequency trees.

Simple arithmetic, the biggest single skill by marks (292), sits here: it
needs fluency, not discovery.

### The order to write in

1. **Openings for the eight top-mark skills that have no teaching.** The top
   19 skills carry half the marks. These eight had nothing, and the plan was
   once to give each a briefing. That changed on 2026-12-15: a briefing is
   for revising (D3), so each gets the opening its kind of skill needs.

   | skill | opening | note |
   |---|---|---|
   | simple arithmetic | quickfire round | needs fluency, not discovery |
   | factors and multiples | quickfire round | |
   | indices | investigation | the index laws one (§6) |
   | sequences | investigation | already on the list (§6) |
   | substitution | investigation or worked example | next on the algebra spine |
   | simplifying expressions | investigation or worked example | algebra spine; like terms is borderline |
   | time calculations | worked example | borderline (2.5 hours is not 2 h 50) |
   | simple charts | worked example | |

   The quickfire rounds wait for increment 4. The worked examples wait for
   the worked-example stop (§4).
2. **Then one path at a time**, each finished before the next:
   - **Ratio and proportion first.** Reverse percentage, growth and decay
     and inverse proportion were all investigated by 2026-12-12. Two skills
     still have no opening:
     - **Simplifying ratio.** §6 groups it with the ratio investigation, but
       that investigation leaves it out as a separate prerequisite skill
       (`data/investigations/ratio.ts`).
     - **Direct proportion (y = kx).** The proportion investigation leaves
       it out too, and §6 does not sort it.

     Each needs an opening (quickfire or worked example, most likely) to
     finish the path. A briefing for either is revision material, not part
     of the path.
   - **Then the algebra spine**: function machines (investigation built,
     2026-12-13) → substitution → simplifying and forming expressions →
     linear equations (built). Substitution also sits under compound units.

At about one investigation a week, with the reviewer's rounds, the 18 are
four to five months, and a path finishes every few weeks on the way. **The
reviewer's review time is the real limit:** one investigation in review at a
time, each walked through the 12 review lessons before it is handed over.
Higher adds its own (circle theorems, vectors, functions), not counted here.

## Not in scope

- Locking content behind earlier stops (D2).
- Changing prices. D7 changes what is free, not what anything costs.
- Writing an opening for every skill first. The track ships
  with practice-only stops and shows them honestly.
- Leagues, gems, lives (D8).

## Open questions for the reviewer

1. ~~**D7:** sign off the split.~~ **Decided 2026-12-05:** three new stops a
   day for free students, from the first day; paid has no limit (D7).
2. ~~**D2:** who settles the choices the graph leaves open?~~ **Decided
   2026-12-15:** the drafted order stands, Ratio and Proportion before
   algebra. Beside the next stop, the track offers one ready unit per strand
   (D2). The placement test sets where a Higher student starts, and Higher
   has no early units of its own.
3. ~~**D1:** around 25 units, or fewer and larger ones?~~ **Decided
   2026-12-15:** the 21 in the draft (27 for Higher).
4. **D9:** does a quickfire round count as one piece of evidence towards
   mastery (recommended), or build a separate fluency score?
5. ~~**§6:** the sort of every skill: which would you move?~~ **Decided
   2026-12-15:** approved as proposed, every skill listed by unit in §6.
   Borderline skills are worked examples by default.
6. **D1, the drawn map on phones:** the unit view and the list on a phone,
   and the full course map only on wider screens (proposed), or the full
   map scrolling sideways?
7. **D10:** can mastery lapse? Shape 1 (permanent, review only reorders —
   recommended), shape 3 (a `due` marking beside `mastered`), or shape 2
   (mastery decays)? And is "two weeks, then six" a first interval worth
   arguing about?

## Pointers

- Duolingo's post on the path:
  https://blog.duolingo.com/new-duolingo-home-screen-design/
- The direction this follows: doc 32, D7.
- Placement: doc 17. Class sessions: doc 29. Board mode: doc 34.
- Code: `data/skills.ts`, `data/courses.ts`, `lib/skills/skillGraph.ts`,
  `lib/skills/masteryProgress.ts`, `lib/skills/courseSetup.ts`,
  `lib/skills/skillEntry.ts` (which already chooses between investigation,
  briefing and practice for a skill).
