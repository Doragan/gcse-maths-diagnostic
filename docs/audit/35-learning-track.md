# 35 — A learning track

**Status:** plan, 2026-11-30; the three kinds of stop, quickfire rounds and the writing list (D3, D9, §6) added the same day. Nothing built.
**Follows:** [32 — investigation integration](32-investigation-integration-plan.md), D7
("the long term: a progress track"), which said the increments should not
close this off.
**Asked for by the reviewer**, who pictured it as a video-game tech tree, with
Duolingo as the example from elsewhere.

## The idea

A student picks a course and works along a **track**: one skill, then the
next. Each stop teaches the skill (the investigation, then the briefing) and
then practises it until it is mastered.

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

### D3 — What happens at a stop: three kinds, matched to the skill

Every stop ends the same way: the **briefing** (shaping the skill for the
exam), then **practice** until mastered. What comes first depends on what
kind of skill it is (reviewer, 2026-11-30):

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

### D6 — Where a student starts, and who steers

- **A student on their own** starts where the placement test puts them, on
  the course and tier their target grade gives.
- **A teacher can point the path.** "My class is on ratio this week" moves
  the glowing stop for the whole class. This fits class sessions, and needs
  no pupil logins, which matters for the trust that takes two months to
  approve one (memory: `project_trust_conversation`).

### D7 — Free and paid: **open, the reviewer's call**

A track is practice focused on one skill at a time, which is a paid mode
today. Three options:

1. **Show the track to everyone, and gate practice as now.** Free students
   see the track and the teaching, and pay to practise along it.
2. **Free first stop in every unit.** Enough to feel the track working.
3. **A number of free stops each week,** like the investigation-unlock idea
   (memory: `project_investigation_targets`).

Recommended: **option 1 for the first increments.** It changes no pricing,
and the measurement in §5 should not be mixed up with a pricing change.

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

## 4. Increments, in order

1. **"Next stop."** At the end of every investigation, briefing and practice
   set, offer the next skill in the course's order, by name. This needs only
   a first sequence per course (D2), and nothing in the database.
2. **A plain track page per course.** Units and their stops, each shown as
   not started, in progress or mastered from existing data, with one stop
   glowing as next. It starts where placement puts the student. Text and
   ticks, no drawn map.
3. **Measure** (§5) for about four weeks before going further.
4. **Quickfire rounds** (D9): the round component, and questions for the
   first few recall skills on the most-used path.
5. **Checkpoints** at the end and start of each unit (D4).
6. **Review stops** (D5), built from quickfire rounds.
7. **The drawn map** (D1): units as a small tech tree.
8. **A teacher pointing the path** (D6), once a real class has used a class
   session.

Writing carries on alongside, in the order §6 sets out.

## 5. How we will know

- **Day-2 return**, before and after increment 1, by the same method as
  `project_retention_baseline`, so the series stays comparable.
- **"Next stop" clicked**, as a share of the times it was shown.
- **Stops started per active student per week.**
- **Caveat:** outside traffic is thin and lumpy: one Reddit day (7 November)
  brought 29 of the 44 outside investigation visits in eight weeks (doc 32).
  Read changes over weeks, not days, and say how few students are behind
  each figure.

## 6. What to write, for Foundation

Every Foundation skill sorted into the three kinds of stop (D3), measured
against the marks on the coded GCSE Foundation papers (3,753 marks over
118 skills, `data/skillExamProfiles.json`, 2026-11-30). **The sort is
judgement, not measurement**: a draft for the reviewer to argue with.
Investigations are grouped by the idea they teach, so one can cover several
skills.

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

Each has a real misconception, but a briefing with a spot-the-mistake block
may serve as well. **Decide by the wrong-answer data:** a skill whose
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

1. **Briefings for the eight top-mark skills that have none:** simple
   arithmetic, time calculations, indices, simple charts, simplifying
   expressions, sequences, substitution, factors and multiples. The top 19
   skills carry half the marks, and the other 11 already have a briefing, so
   this puts one under every skill in that half.
2. **Then one path at a time**, each finished before the next:
   - **Ratio and proportion first**: briefings already cover 93% of its
     marks, and three of its eight skills are investigated. Still to do:
     investigations for reverse percentage, growth and decay and inverse
     proportion, and briefings for simplifying ratio and direct proportion.
   - **Then the algebra spine**: function machines → substitution →
     simplifying and forming expressions → linear equations. Substitution
     also sits under compound units.

At about one investigation a week, with the reviewer's rounds, the 18 are
four to five months, and a path finishes every few weeks on the way. **The
reviewer's review time is the real limit:** one investigation in review at a
time, each walked through the 12 review lessons before it is handed over.
Higher adds its own (circle theorems, vectors, functions), not counted here.

## Not in scope

- Locking content behind earlier stops (D2).
- Changing prices (D7 is a decision to take, not something to build).
- Writing a briefing or investigation for every skill first. The track ships
  with practice-only stops and shows them honestly.
- Leagues, gems, lives (D8).

## Open questions for the reviewer

1. **D7:** which free/paid option?
2. **D2:** who settles the choices the graph leaves open: the order of
   skills that do not depend on each other, and the grouping into units? I
   can draft them from the graph for you to edit, Foundation first.
3. **D1:** around 25 units across a course, or fewer and larger ones?
4. **D9:** does a quickfire round count as one piece of evidence towards
   mastery (recommended), or build a separate fluency score?
5. **§6:** the sort of every skill into the three kinds of stop is my
   judgement. Which would you move?

## Pointers

- Duolingo's post on the path:
  https://blog.duolingo.com/new-duolingo-home-screen-design/
- The direction this follows: doc 32, D7.
- Placement: doc 17. Class sessions: doc 29. Board mode: doc 34.
- Code: `data/skills.ts`, `data/courses.ts`, `lib/skills/skillGraph.ts`,
  `lib/skills/masteryProgress.ts`, `lib/skills/courseSetup.ts`,
  `lib/skills/skillEntry.ts` (which already chooses between investigation,
  briefing and practice for a skill).
