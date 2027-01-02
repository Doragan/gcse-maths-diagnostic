# Class session data processing terms

**DRAFT. NOT TO BE ISSUED OR SIGNED WITHOUT LEGAL REVIEW.**

_Version 0.1, 2027-01-01. These are the written terms that Article 28 of the UK GDPR
requires when one organisation processes personal data for another. They cover class
sessions only. Pupil accounts are different: there the Provider is a controller, and
`docs/legal/dpa-schools.md` applies. Questions for the solicitor are at the end._

---

## 1. Parties

**The Processor:** Christopher Reay, a sole trader trading as **Mathsense**, of
[ADDRESS], United Kingdom ("Mathsense"). ICO registration **ZC152231**.
Contact: privacy@mathsense.net

**The Controller:** [SCHOOL, TRUST OR TUTORING BUSINESS], of [ADDRESS] ("the School").
Contact for data protection: [NAME, EMAIL]

## 2. What these terms cover

2.1 A class session is a lesson that a teacher at the School runs on Mathsense. Pupils
join with a code and a first name, and have no account.

2.2 The School decides to run each session and why. It is the controller. Mathsense
processes the data for the School and is its processor.

2.3 These terms do not cover pupil accounts, teacher accounts or usage statistics. For
those Mathsense is the controller, and its privacy notice applies.

## 3. The processing

| | |
|---|---|
| **Subject matter and purpose** | Running a maths lesson in which the teacher sees pupils' answers as they are given |
| **Nature** | Collecting, storing, displaying to the teacher, and deleting |
| **Duration** | From the start of a session until it is deleted (section 9) |
| **Data subjects** | Pupils in the lesson, who may be under 13 |
| **Personal data** | The first name typed, and when the pupil joined. For each question answered: which question, when, whether it was right, how many parts were right, and which common mistake a wrong answer matched |
| **Not collected** | Email address, password, year group, or the answer typed |
| **Special category data** | None is asked for. The School will tell pupils to enter a first name only |

## 4. Instructions

4.1 Mathsense will process the data only on the School's documented instructions. These
terms, and what a teacher does in Mathsense to start, run and close a session, are those
instructions.

4.2 If the law requires Mathsense to process the data in another way, it will tell the
School first, unless the law forbids that.

4.3 Mathsense will tell the School straight away if it believes an instruction breaks data
protection law.

4.4 Mathsense will not use the data for its own purposes, add it to any pupil's record,
or use it for advertising.

## 5. The School's responsibilities

The School will:

- have a lawful basis for the session and tell pupils, and parents where needed, about it
- share the session code only with the pupils taking part
- ask pupils to type a first name, or another name the teacher will recognise, and nothing
  else
- close each session when the lesson ends

## 6. Confidentiality and security

6.1 Anyone Mathsense authorises to handle the data will be bound to keep it confidential.
At the date of these terms, that is Christopher Reay alone.

6.2 Mathsense will keep appropriate security measures in place, including:

- encryption in transit, and at rest by its hosting providers
- database rules that stop pupils and other teachers from reading session data
- a server check that the person asking for results owns the session
- a limit on the length of the name, and a check that refuses email addresses

6.3 Mathsense does not hold ISO 27001 or Cyber Essentials certification and has not had an
independent penetration test.

## 7. Sub-processors

7.1 The School gives general permission for Mathsense to use these sub-processors:

| Sub-processor | What it does | Where |
|---|---|---|
| Supabase | Stores the session data | London, United Kingdom |
| Vercel | Runs the website | London, United Kingdom |
| Upstash | Limits repeated attempts to join. Holds the IP address of the device for minutes, and no session data | London, United Kingdom |

7.2 Mathsense will give the School at least 30 days' notice by email before adding or
replacing one. The School may object. If the objection cannot be resolved, the School may
stop using class sessions and end these terms.

7.3 Mathsense will have a written contract with each sub-processor that gives the data the
protection these terms require, and remains responsible to the School for what they do.

7.4 Mathsense will not store the data outside the United Kingdom without the School's
written agreement and a lawful transfer safeguard.

## 8. Helping the School

8.1 Mathsense will help the School, as far as is reasonable, to:

- answer requests from pupils and parents about their data
- meet its duties on security, breach reporting, data protection impact assessments and
  consulting the ICO

8.2 Because a session is deleted so soon, a request about its data must reach Mathsense
while the session still exists. After that there is nothing to provide.

8.3 Mathsense will pass on any request it receives directly from a pupil or parent without
undue delay, and will not answer it unless the School asks it to.

## 9. Deletion

9.1 A session stops accepting answers six hours after it starts, or when the teacher closes
it.

9.2 An automatic job runs each evening at about 22:40 UTC. It deletes every session that
ended at least an hour earlier, with all its names and answers. A session that ends later
than that is deleted by the job on the following evening.

9.3 Deleted sessions cannot be recovered through Mathsense. Any copy in a hosting provider's
backup is overwritten in the normal backup cycle and is not used for anything else.

9.4 If these terms end, any remaining session data is deleted in the same way. Since the
teacher can see the results until then, no separate copy is returned.

## 10. Personal data breaches

10.1 Mathsense will tell the School without undue delay, and in any case within 48 hours,
after becoming aware of a breach affecting its session data.

10.2 It will say what happened, whose data and what data was involved, the likely effects,
and what is being done. If some of that is not known yet, it will follow as soon as it is.

10.3 Reporting to the ICO, and telling pupils or parents, is for the School to decide.

## 11. Showing compliance

Mathsense will give the School the information it needs to show that these terms are being
followed, and will allow and contribute to audits, including inspections, by the School or
an auditor it appoints. The School will give reasonable notice and, where written answers
are enough, will use those first.

## 12. Length, changes and law

12.1 These terms start when both parties have agreed to them, and last for as long as the
School uses class sessions.

12.2 Changes must be agreed in writing.

12.3 If these terms conflict with Mathsense's Terms of Service on session data, these terms
come first.

12.4 The law of England and Wales applies.

---

**For Mathsense:** ................................  Date: ..............

**For the School:** ..................................  Date: ..............

Name and position: ..................................

---

## Drafting notes — remove before issue

_Questions for the solicitor:_

1. _**How schools accept these terms.** Class sessions are live now and any teacher can run
   one without agreeing to anything in writing. Could these become standard terms that a
   teacher accepts before the first session? If so, can a teacher bind the school?_
2. _**Sessions already run.** What, if anything, should be done about sessions held before
   these terms existed? All of that data has been deleted._
3. _**Tutors.** For a self-employed tutor there is no school. Is the tutor the controller?_
4. _**Liability.** These terms say nothing about limits. The Terms of Service limit is £50 or
   twelve months' fees. Should it apply here?_
5. _**Support and logs.** Hosting providers' own logs may hold IP addresses for longer than a
   session lasts. Does section 3 need to say so?_

_To check before issue:_

- _the backup statement in 9.3, against the Supabase plan in use_
- _that the Upstash database is in London only, with no other read regions_
- _that the data processing agreements with Supabase, Vercel and Upstash are in place, and
  filed_
- _that the 48 hours in 10.1 is a promise one person can keep. The school agreement says 72_
- _section 9.2, if the nightly job is changed to clear late sessions sooner_
