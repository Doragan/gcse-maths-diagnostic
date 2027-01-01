# Data protection agreement — schools

**DRAFT. NOT FOR SIGNATURE WITHOUT LEGAL REVIEW.**

_Version 0.3, 2027-01-01. The reasoning behind this document, and the evidence for
every factual claim in it, is in `docs/audit/21-school-data-protection-position.md`.
Section 3 (Roles) is the part a solicitor most needs to look at: it departs
deliberately from the processor arrangement a school will expect, and the
departure is substantive rather than cosmetic._

_**v0.2 corrects a factual error in §4.** v0.1 told the School that a teacher
cannot see which questions a Pupil answered or the answers they gave. That is
true of practice and false of mini-exams, which a teacher may open in full
(`get_class_exam_paper`). The correction is §4.2, and it matters more than a
wording fix: it was a claim a DPO could have disproved in ten minutes by sitting
a mini-exam as a pupil and opening it as a teacher. See `docs/audit/23` §2.3._

_**v0.3** brings §3.4, §4, §7 and §8 into line with the service: class sessions are
excluded and have their own terms, class invitations are covered, and Resend also
carries messages and question reports._

**Before issuing this to anyone, fill in:** the Provider's address (see §1 — a
service address is sufficient and need not be a home address), and the School's
details.

---

## 1. Parties

**The Provider:** Christopher Reay, a sole trader trading as **Mathsense**, of
[ADDRESS], United Kingdom.
Registered with the Information Commissioner's Office, registration **ZC152231**.
Data protection contact: privacy@mathsense.net

**The School:** [NAME], of [ADDRESS] ("the School").

In this agreement "Pupil" means a person who holds a Mathsense student account and
is a member of a class belonging to a teacher of the School.

---

## 2. What this agreement covers

The School purchases a number of **student seats**. That entitles Pupils who are
members of the School's classes to the full Mathsense service for the period
covered.

This agreement covers the personal data involved in that arrangement. It does not
cover class sessions run without pupil accounts, which have their own terms (§3.4).
It does not
vary the Mathsense privacy notice, which governs the Provider's relationship with
each Pupil directly, and which is published at mathsense.net/privacy.

---

## 3. Roles — please read, this is not the usual arrangement

Most school software is supplied on the basis that the school is the controller
and the supplier is its processor: the school decides, and the supplier acts on
instruction. **Mathsense is not built that way**, and it is better to say so
plainly than to sign a document that describes something the product does not do.

**3.1** A Mathsense student account is created by the Pupil. It exists before the
School's involvement, is not created by the School, and continues to exist if the
School's arrangement ends. The Provider is the **controller** of that account and
of the data in it.

**3.2** A teacher of the School sees a Pupil's record **because the Pupil joined
that teacher's class**, using a class code, as their own act. The Pupil may leave
the class at any time, which ends the disclosure. The School cannot create, join,
or end a membership on a Pupil's behalf, and the Provider has no mechanism by
which it could do so on the School's instruction.

**3.3** Accordingly the parties are **independent controllers** in respect of the
data disclosed to the School. The School is the controller of its own use of what
it sees, including anything it records in its own systems.

**3.4** The Provider does **not** act as the School's processor, because the
School does not instruct the Provider to process anyone's personal data. If the
parties later agree an arrangement under which the School directs the enrolment or
administration of Pupil accounts, that is a different arrangement and this
agreement must be replaced before it begins.

**Class sessions are the one exception.** When a teacher runs a class session, in
which pupils join with a code and a first name and have no account, the School is the
controller and the Provider is its processor. The *Class session data processing
terms* (`docs/legal/class-session-terms.md`) govern that processing, not this
agreement.

**3.5** Notwithstanding §3.4, the Provider gives the School the commitments in §6
to §11 below. Those are the assurances a school would ordinarily obtain from a
processor. The Provider offers them because they reflect what it does in any
event, and does not offer them as an admission that it acts as a processor.

---

## 4. The data involved

**Categories of data subject:** Pupils; teachers and staff of the School who hold
Mathsense accounts.

**Personal data disclosed to the School about a Pupil:**

- the Pupil's chosen display name
- the Pupil's year group, where they supplied one
- the Pupil's **practice record**: which maths skills they attempted, whether each
  attempt was correct, when it happened, and of what kind
- any **mini-exam the Pupil sits**, including the paper itself and the answers
  they gave (§4.2)
- work the teacher set for them, and papers the teacher marked for them
- for work the teacher set, which common mistakes the class made, as counts

**§4.1 — the practice record includes private practice, and pre-dates the class.**
A Pupil's skill map is built from everything they do on Mathsense, not only from
work a teacher set, and what a teacher sees is that whole record — including
practice done before they joined the class. This is stated in the Pupil-facing
privacy notice and on the screen where a Pupil joins a class, and it is drawn to
the School's attention here because it is more than a school might assume.

**§4.2 — mini-exams are disclosed in full, unlike practice.** Where a Pupil sits
a Mathsense mini-exam, a teacher of their class may open the paper and see every
question and every answer the Pupil gave. A mini-exam is assessment rather than
private practice, and marking it means reading it. This is the one place the
withholding in the list below does not apply, and it is stated separately so it
cannot be read as an exception the School was not told about.

**Personal data NOT disclosed to the School:**

- the **email address on the Pupil's account** — the Mathsense student record
  contains no email address. It is held only by the authentication provider and is not reachable by
  any teacher-facing function. This is a property of the system's design, not an
  access rule that could be changed by configuration. Where a teacher invites people
  to a class by email, the Provider stores the addresses the teacher types, shows them
  to that teacher, and deletes them after 180 days.
- the Pupil's password, which the Provider does not hold in readable form
- which individual questions a Pupil answered **in practice**, or the answers they
  gave there. The teacher gets the skill map, never a transcript of private
  practice. Mini-exams are the exception and are disclosed in full (§4.2).
- any data about a person who is not an active member of that teacher's class

**Special category data:** none is collected. Mathsense does not ask for, and has
no field for, health, ethnicity, special educational needs, or any other special
category of data.

---

## 5. Lawful basis

The Provider processes Pupil data on the basis of performance of its contract with
the Pupil, and legitimate interests in enabling a teacher to see the results of a
Pupil who has chosen to join their class. Optional practice-reminder emails are
sent only on the Pupil's opt-in consent, which the Pupil may withdraw at any time.

The School is responsible for its own lawful basis for its use of the data it
receives.

---

## 6. Security

The Provider will maintain appropriate technical and organisational measures,
which currently include:

- row-level security on every database table, so access is enforced by the
  database rather than only by application code
- all cross-account reads confined to server-side routes running with elevated
  privilege, each gated on class ownership and active membership, and each
  returning only named columns
- encryption in transit throughout, and at rest by the hosting providers
- no pupil email address stored in the pupil record (§4)

**§6.1 — what the Provider does not have.** The Provider does not hold ISO 27001
or Cyber Essentials certification, and has not commissioned an independent
penetration test. The Provider is a sole trader and has not appointed a statutory
data protection officer, not being required to. The Provider states this rather
than leaving it to be discovered.

---

## 7. Sub-processors

| Sub-processor | Purpose | Location of processing | Transfer mechanism |
|---|---|---|---|
| Supabase | Database and authentication | London, United Kingdom | — |
| Vercel | Website hosting | London, United Kingdom | — |
| Stripe | Payment processing — receives an email address and payment details only, never practice or results data | Irish contracting entities; transfers to the United States | Standard Contractual Clauses, the UK Addendum, and the EU-US Data Privacy Framework |
| Brevo | Sending password resets, sign-up confirmations and class invitations — receives an email address, and for an invitation the class and teacher names | European Union (France) | None required for an EU-to-UK transfer. Brevo runs on infrastructure including Google Cloud and Cloudflare, US companies, under Standard Contractual Clauses |
| Resend | Sending **opted-in practice reminders**, and carrying contact messages, feedback and question reports to the Provider — receives an email address and whatever the message contains, which for a question report includes the answer typed | **United States** | Standard Contractual Clauses in its data processing addendum, and the Data Privacy Framework including the UK Extension |
| Upstash | Rate limiting — holds the visitor's IP address for approximately one minute to prevent automated abuse | London, United Kingdom | — |
| Google sign-in | Only where a Pupil chooses to sign in with Google, which passes us their name and email address | **United States** | Data Privacy Framework, UK Extension |

_Locations verified 2026-09-22 against provider documentation and by resolving
the live endpoints. Evidence and method are recorded in `docs/audit/21` §5._

**Google Analytics was removed on 2026-10-10** and is no longer a sub-processor.
It was the only recipient of any data about how a Pupil uses the service, and the
only one carrying an advertising linkage. Nothing replaced it: product analytics
are now first-party only, stored in the Provider's own database in the United
Kingdom against a per-tab identifier rather than an account. Messages, question reports,
reminder events and subscription events are recorded with an account reference. The
consent banner went with it, having had no other purpose.

**§7.1 — international transfers.** Two of the recipients above process personal
data in the United States, each under the mechanism named in the table.

Google **sign-in** is optional for the Pupil and is offered alongside an ordinary
email and password; choosing one or the other restricts nothing in the service.
No practice data, results data or account data is sent to Google by any route.

Resend receives an email address in order to send a reminder. It also receives what
a Pupil writes to the Provider through a contact, feedback or question-report form.
No practice record or mini-exam is sent to it.

**Everything the Provider stores about a Pupil is stored in the United Kingdom.**
The database, the website, the rate limiter and the product analytics are all
hosted here. The two recipients above that process in the United States receive
an email address, in the case of Google sign-in a name, and in the case of Resend
any message or question report the Pupil sends. They never receive the practice
record. Since Google Analytics was removed, **no usage data about a Pupil
leaves the United Kingdom at all.**

⚠ **Before issue:** re-check that the Data Privacy Framework still stands. It is
under appeal and two equivalent arrangements have already collapsed, so the line
above should not be copied forward unchecked. See `docs/audit/21` §5.

**§7.2** The Provider will give the School reasonable notice of any new
sub-processor that would process Pupil data, and the School may object.

---

## 8. Retention and deletion

- Data is retained while the account is in use.
- A student account with no sign-in and no practice for **one year** is deleted
  in full, automatically.
- A Pupil may delete their own account at any time from Account settings, which
  permanently removes their practice history, progress and class memberships.
- On request, the Provider will delete a named Pupil's account.
- Usage statistics, messages and question reports are deleted from the Provider's
  database after 180 days, and class invitations 180 days after they are made.

**§8.1** Expiry of the School's seat arrangement does **not** delete Pupil
accounts, and does not end a Pupil's access to their own record. The accounts
belong to the Pupils. What ends is the additional service the School paid for, and
the teacher's continued view of members' records.

---

## 9. Data subject rights

A Pupil may exercise their rights directly with the Provider, and the Provider
will respond to them directly, because the Provider is the controller of the
account. The Provider will assist the School with any request the School receives
that concerns data the School obtained through Mathsense.

---

## 10. Personal data breaches

The Provider will notify the School **without undue delay, and in any event within
72 hours** of becoming aware of a personal data breach affecting the School's
Pupils, giving what is known at the time and updating as more becomes known.

---

## 11. Audit

The Provider will answer reasonable written questions from the School about its
handling of Pupil data, and will provide evidence where it reasonably can. Given
the Provider's size, an on-site audit is not offered as a matter of course but
will not be unreasonably refused where a School has a specific concern.

---

## 12. Term

This agreement runs for as long as the School holds seats, and the obligations in
§8, §9 and §10 survive its end for as long as the Provider holds data obtained
under it.

---

**Signed for the Provider:** ................................  Date: ..............

**Signed for the School:** ..................................  Date: ..............

---

_Drafting notes, to be removed before issue:_

1. _Counterparty is a sole trader. If the Provider incorporates, §1 must be
   restated and any signed copy novated — cheaper before the first signature than
   after._
2. _§3 is deliberately unusual. A school's procurement may return their own
   processor agreement as a matter of course; that document will describe an
   arrangement this product does not implement, and signing it would commit the
   Provider to instructions it has no mechanism to receive._
3. _A DPIA now exists — `docs/legal/dpia-student-data.md`, v0.6, draft and not
   yet signed off. It should be signed off before this agreement is issued to
   anyone, because a school that asks for it will be given a document whose
   own status line says DRAFT._
4. _**The contradictory live page is gone, as of 2026-09-17.** `mathsense.net/dpa`
   served an Article 28 processor agreement — School as Controller, Mathsense as
   Processor, signature block, a three-row sub-processor schedule — for as long
   as this draft has existed, and neither this document nor `docs/audit/21`
   noticed. It has been replaced by a position statement consistent with §3 here
   (`app/dpa/page.tsx`), and the two Terms references to a "Data Processing
   Agreement" now point at it. **Nobody is known to have signed the old page**,
   which invited a school to request a signed copy by email; if anyone did, this
   note is where to start. Found by the red-team pass in `docs/audit/23`._
5. _§7's sub-processor table was **verified on 2026-09-22**, and every location
   is now evidenced rather than recalled — the method is recorded per row in
   `docs/audit/21` §5. The claim that Google was the only transfer outside the UK
   and EU was **false**: Resend stores in the United States as well, which is
   children's email addresses rather than page views. Corrected here and in the
   privacy notice._

   _**The Upstash region was confirmed as London at the console on 2026-09-23**,
   which completes the table. Every store of Pupil data is now evidenced as being
   in the UK. One cheap residual is noted in `docs/audit/21` §5: the endpoint is
   latency-routed, so confirm the database is Regional, or that its read-region
   list is London alone, before this is issued._

   _**One thing still blocks issue:** a re-check that the **Data Privacy
   Framework still stands**, since it is under appeal and two equivalent
   arrangements have already collapsed._
