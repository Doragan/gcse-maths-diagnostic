
import SiteNav from '../../components/SiteNav'
import { SITE_NAV_HEIGHT } from '../../lib/styles'

export default function PrivacyNoticePage() {
  return (
    <>
    <SiteNav />
    <main style={styles.page}>
      <div style={styles.container}>

        <div style={styles.header}>
          <h1 style={styles.title}>Mathsense Privacy Notice</h1>
          <p style={styles.subtitle}>How Mathsense collects, uses and protects your personal data</p>
          <p style={styles.meta}>Version 1.7 — Last reviewed: 1 January 2027</p>
        </div>

        <Section title="The short version">
          <Ul items={[
            'We keep your name, your email address and a record of the maths you practise, so we can show you how you are getting on.',
            'If you join a teacher’s class, that teacher can see your practice record, including practice from before you joined, and can read your mini-exam answers. They cannot see the email address on your account.',
            'We never sell your data or use it for adverts.',
            'You can leave a class or delete your account whenever you like.',
            'If anything here worries you or does not make sense, email privacy@mathsense.net. You can ask a parent or carer to do it for you.',
          ]} />
          <P>The rest of this page gives the full details.</P>
        </Section>

        <Section title="1. Who we are">
          <P>Christopher Reay is a sole trader operating the Mathsense service at mathsense.net ("Mathsense", "we", "us"). Mathsense is registered with the Information Commissioner's Office (ICO) as a data controller.</P>
          <P>ICO registration number: ZC152231</P>
          <P>You can contact us about data protection at:<br />
          Email: <a href="mailto:privacy@mathsense.net" style={styles.link}>privacy@mathsense.net</a><br />
          Address: 65 Amherst Road, Fawdon, NE3 2QR</P>
        </Section>

        <Section title="2. Who this notice applies to">
          <P>This privacy notice applies to:</P>
          <Ul items={[
            'Students (learners) who create their own account to practise, and anyone who practises without one',
            'Teachers, tutors and school staff who create accounts, classes and assessments',
            'Parents and carers who pay for a student’s subscription',
            'Anyone a teacher invites to a class by email, and anyone who sends us a message',
          ]} />
          <P>Mathsense is intended for users aged 13 and over. If you are under 13, you must not create an account. We treat all learner accounts as potentially belonging to a child under 18 and apply heightened privacy protections accordingly.</P>
          <P>
            <strong>Class sessions are the one exception, and it is deliberate.</strong>{' '}A teacher can
            start a class session and give their pupils a code; a pupil joins by typing a first name,
            with no account, no email address and no password. There is no 13+ requirement, because
            there is no account being created and no agreement being made with the pupil. The school
            decides to run the session and is the controller of what it produces, under its own
            privacy information; we act on the school&apos;s instruction for that session only. What
            we hold is set out in section 3, and is deleted automatically — see section 7.
          </P>
        </Section>

        <Section title="3. What data we collect">
          <SubHeading>Teachers</SubHeading>
          <Ul items={[
            'Email address (via account registration)',
            'The name you want your students to see, if you give one',
            'Payment information (processed securely by Stripe — we do not store card details)',
            'Classes you create, and the work you set and mark',
            'If you pay for a plan: its status, and the reference numbers our payment provider uses to identify it',
          ]} />
          <SubHeading>Students</SubHeading>
          <Ul items={[
            'Display name (the name you choose at registration or enter when joining an assessment)',
            'Email address — held by our authentication provider for sign-in and password recovery. It is not stored in your student record, and your teacher cannot see it through Mathsense. If a teacher invites you by email, they already have the address they typed.',
            'Year group, and the course you are studying, if you tell us',
            'Confirmation that you are aged 13 or over',
            'Your practice record: which maths skills you attempted, whether each attempt was correct, when it happened, and what kind of activity it was. If a wrong answer matches a common mistake, we record which mistake. Your skill map is worked out from these.',
            'Which lessons you have finished, and which skills you have started on the learning track',
            'Mini-exams you sit: the paper itself, the answers you gave, and the score. These are kept so you can re-open a paper and so your progress is comparable over time.',
            'Papers a teacher marks for you, and the marks they entered',
            'Assignments set for you and your attempts at them, and which classes you have joined or left',
            'If you or a parent pays for a subscription: your subscription status, and the reference numbers our payment provider uses to identify the subscription. We never hold your card details.',
          ]} />
          <SubHeading>Parents and carers</SubHeading>
          <P>If you pay for a student’s subscription, our payment provider, Stripe, collects your email address and payment details. We can see the payment in our Stripe account. We never hold your card details.</P>
          <SubHeading>People invited to a class</SubHeading>
          <P>A teacher can invite someone to a class by typing in their email address, which may be a student’s or a parent’s. We get that address from the teacher, not from you. We store it with the class, whether the invitation was accepted and by which account, and the teacher can see it in their class list. We do not create an account for you, and nothing else happens unless the invitation is accepted.</P>
          <SubHeading>Messages and reports you send us</SubHeading>
          <Ul items={[
            'Contact form: your name, email address, message and, if you say, whether you are a student, parent or teacher.',
            'Feedback: your message, your email address if you leave one, and your account’s reference number if you are signed in.',
            'Reporting a problem with a question: what you tell us, the question, the answer you typed, and your account’s reference number if you are signed in.',
          ]} />
          <P>Please do not put anything private in a message that we do not need to know.</P>
          <P>
            These are stored with the identifier of the browser tab you sent them from, so a
            message or report can be connected to the pages opened in that tab.
          </P>
          <SubHeading>Automatically collected data</SubHeading>
          <Ul items={[
            'Basic usage logs (collected by Supabase and Vercel for security and performance purposes)',
            'Product analytics we store ourselves: pages viewed and actions taken, recorded against a per-tab session identifier rather than your account',
            'The campaign name in a link, if you followed one of our own links or adverts that carries one. We do not record the click number Google adds to an advert.',
            'The website you arrived from, if you followed a link — the site’s name only, such as “google.com”. We never record the page you came from or anything you searched for.',
          ]} />
          <P>
            <strong>We no longer use Google Analytics.</strong> It was removed in
            October 2026, along with the cookie banner that asked you about it. There is
            now no third-party analytics on Mathsense, no advertising measurement, and
            no usage data sent to Google or anyone else.
          </P>
          <P>
            The product analytics listed above are our own. They record which pages were
            opened and which actions were taken, against a short identifier that lives
            only in the current browser tab and disappears when you close it. We do not
            record which account it belongs to, except when you send us a message or report,
            as described above. We also record, against your account, that we sent you a
            reminder email and whether you followed its link, and when a subscription starts
            or ends. All of this is kept in our database in the United Kingdom for up to six
            months. You can turn the page and action statistics off with the switch on this
            page; the choice applies to the browser you make it in. We use them to see which parts of Mathsense
            are used and which are not.
          </P>
          <P>
            If you have used Mathsense before, your browser may still hold cookies that
            Google set while analytics were switched on. Nothing is being sent to them
            any more. You can clear them through your browser&apos;s settings for this
            site if you would like them gone.
          </P>
          <SubHeading>Pupils in a class session</SubHeading>
          <P>
            A class session collects less than anything else in Mathsense, and this is the whole
            list:
          </P>
          <Ul items={[
            'The first name typed on joining. The field asks for a first name, is limited to 24 characters, and rejects anything that looks like an email address.',
            'Which questions were answered, when, and whether each was right or wrong, including how many parts of a longer question were right.',
            'If a wrong answer matches a common mistake, which mistake it was. We do not store what the pupil typed.',
          ]} />
          <P>
            There is <strong>no email address, no password, no account and no year group</strong>,
            and no identifier that survives the session. We cannot link it to any other data we
            hold, including a Mathsense account the same pupil may have, because there is nothing
            in it to link on.
          </P>
        </Section>

        <Section title="4. Why we collect your data and our legal basis">
          <SubHeading>Teachers</SubHeading>
          <P>We process teacher data on the basis of contract performance (to provide the Mathsense service you have signed up for) and legitimate interests (to manage accounts, prevent fraud, and improve the service).</P>
          <SubHeading>Students</SubHeading>
          <P>We process student data on the basis of:</P>
          <Ul items={[
            'Contract performance — to give you the practice, progress tracking and mini-exams the service is made of',
            'Legitimate interests — to let a teacher whose class you have chosen to join see your results, and to maintain the integrity of assessments',
            'Consent — to send you optional practice-reminder emails, only if you opt in. You can withdraw this consent at any time, either from your dashboard settings or via the unsubscribe link in any reminder email.',
          ]} />
          <SubHeading>Parents, people invited to a class, and people who contact us</SubHeading>
          <P>If you pay for a subscription, we process your details to carry out that agreement and to keep the records tax law requires. For invitations and messages we rely on legitimate interests: letting a teacher invite their class, and answering you and fixing what you report.</P>
          <SubHeading>Usage statistics</SubHeading>
          <P>We rely on legitimate interests: understanding which parts of Mathsense are used, so we can improve it. You can object at any time by using the switch in section 3.</P>
          <SubHeading>Pupils in a class session</SubHeading>
          <P>
            Here we are not relying on a basis of our own, because we have no relationship with
            the pupil: no account, no agreement, and nothing kept. Your school decides to run the
            session and is the controller of it, so the lawful basis is the school&apos;s to choose
            and to explain — we are not in a position to state it for them. We act on the
            school&apos;s instruction, for that session only, and delete the result automatically (see section 7).
            If you are a parent and want to know which basis your child&apos;s school is relying
            on, the school is the right place to ask, and we will help them answer.
          </P>
          <P>Your practice, your results and your progress are never used for advertising, and we never sell your personal data or share it for marketing. Since October 2026 no website usage data goes to Google either: we removed Google Analytics, and with it the link to our advertising account. Nothing about how you use Mathsense is now shared with anyone for any advertising purpose. The only non-essential emails we send are practice reminders, and only to students who have actively opted in.</P>
        </Section>

        <Section title="5. How we use your data">
          <Ul items={[
            'To give you practice questions, work out your skill map, and show you your progress',
            'To run mini-exams and diagnostics, and display your results',
            'To allow a teacher whose class you have joined to view class and individual results',
            'To maintain your account across sessions',
            'To send sign-up confirmation and password reset emails',
            'To send an invitation when a teacher invites someone to a class',
            'To read and reply to messages, and to fix questions people report',
            'To send occasional practice-reminder emails — only if you have opted in, and you can turn these off at any time',
            'To see which parts of Mathsense are used and improve it',
          ]} />
          <P>We will never sell your personal data to third parties.</P>
        </Section>

        <Section title="6. Who we share your data with">
          <P>We use a small number of trusted third-party services to operate Mathsense:</P>
          <Ul items={[
            'Supabase (database and authentication) — servers in London, United Kingdom',
            'Vercel (website hosting) — servers in London, UK (eu-west-2)',
            'Stripe (payment processing) — receives an email address and payment details when an account is paid for, whether by a teacher, a student, or a parent paying on a student’s behalf. Stripe may handle this in the United States. It never receives practice or results data.',
            'Resend (email delivery) — stores its data in the United States. It is used for two things. The first is practice reminders, if you have opted in: it receives your email address and the reminder. The second is passing on to us what you send through our contact, feedback and question-report forms: it receives everything in the message, including your name, email address or the answer you typed if they are part of it. If you do neither, Resend never receives your details.',
            'Brevo (email delivery) — servers in the European Union. Receives your email address when we send you a password reset, a sign-up confirmation or a notice about this service, and the address a teacher types when they invite someone to a class. When a teacher signs up, it also carries an alert to us with their name and email address. It never receives your practice or your results. Brevo is a French company; the infrastructure it runs on includes Google Cloud and Cloudflare, which are United States companies, covered by standard contractual clauses.',
            'Upstash (rate limiting) — servers in London, United Kingdom. Briefly holds your IP address to stop automated abuse of our forms and of joining a class. It is held for minutes, is never linked to your account, and is not used for anything else. It also counts invitation emails for up to a day, using a teacher’s reference number and a scrambled form of the invited address.',
            'Google sign-in — only if you choose to sign in with Google. Google then knows you use Mathsense, and passes us your email address and the name on your Google account, which we use to pre-fill your display name. You can sign up with an email address and password instead, and nothing about Mathsense works differently if you do. Google is based in the United States.',
          ]} />
          <P>Supabase, Vercel, Resend, Brevo and Upstash act as our data processors, under data processing agreements. Stripe does too when it takes a payment for us, but decides for itself how it uses payment data to prevent fraud and meet its own legal duties. Google decides for itself how it handles your Google account.</P>
          <P>Where Resend, Stripe or Google handle data in the United States, the transfer is protected by standard contractual clauses with the UK addendum, or by the UK extension to the EU–US Data Privacy Framework. Email us if you would like to know more about these safeguards.</P>
          <P>We do not share your data with any other third parties without your consent, unless required by law.</P>
          <P>
            <strong>Teachers and schools.</strong> When you join a class, your teacher can
            see your display name, your year group, and your practice record: which skills
            you have attempted, whether you got each one right, and when. That includes
            practice you do on your own, not only work your teacher sets, and practice you
            did before you joined the class — your skill map is built from everything you
            do, so sharing it shares all of it. They can also see any work they set or mark
            for you, and which common mistakes the class made in it.
          </P>
          <P>
            <strong>Mini-exams are different from practice.</strong> If you sit a mini-exam,
            a teacher of your class can open the paper and see every question and the answer
            you gave. A mini-exam is assessment rather than private practice, and marking it
            means reading it. This is the one place the limit below does not apply.
          </P>
          <P>
            They <strong>cannot</strong> see the email address on your account, your password, or — for
            ordinary practice — which individual questions you answered or the answers you
            typed. For practice, your teacher gets your skill map, never a transcript of
            what you wrote.
          </P>
          <P>
            Joining a class is your own choice, and nobody can add you to one. You can
            leave at any time from <em>My classes</em>, which stops the sharing from that
            point on.
          </P>
        </Section>

        <Section title="7. How long we keep your data">
          <Ul items={[
            'Active accounts: data is retained while your account is in use',
            'Inactive student accounts: if you do not sign in or practise for 1 year, we delete the account and everything in it',
            'Deleted accounts: your account, and everything in it, is permanently deleted. That includes messages and reports you sent us while signed in or from the same confirmed email address, and class invitations sent to that address. Copies held by our email providers or in backups can take longer to clear.',
            'Teacher accounts: kept until you delete the account or ask us to',
            'Usage statistics, and messages and reports sent through our forms: up to six months. The email that brings us your message may be kept longer if we need it to deal with what you raised.',
            'Class invitations: 180 days from when the teacher first invited you, whether or not it was accepted',
            'Assessments joined with a code and a name, without an account: an older feature, separate from class sessions. The name and results are kept until the teacher, or the person who took it, asks us to delete them.',
            'Payment records: where anyone has paid us — a teacher, a student, or a parent — the record of that payment is retained for 7 years as required by HMRC rules. This is held by our payment provider, Stripe, where we can see it, and it survives deletion of the account, because we are required to keep it.',
            'Class sessions: the first name a pupil types and the record of which questions they got right are deleted automatically, usually the same evening. A session started late in the afternoon or in the evening, and not closed by the teacher, is deleted by the end of the next day. A session stops accepting answers six hours after it starts, or sooner if the teacher closes it.',
          ]} />
          <P>
            <strong>Nothing from a class session is kept or carried anywhere.</strong>{' '}It does not
            become part of any pupil&apos;s record, it does not count towards anyone&apos;s progress,
            and it cannot be recovered afterwards by the teacher, the school or us. That is a
            consequence of how it is built rather than a policy we apply: a session holds no account
            to attach anything to.
          </P>
          <P>
            You do not have to wait for that. You can delete your account yourself at any
            time from <em>Account settings</em>, which removes your practice history,
            your progress, and your class memberships permanently.
          </P>
          <P>
            <strong>Deleting your account also cancels any paid subscription</strong>, so
            you will not be charged again. This applies however the subscription was paid
            for, including by a parent. You do not need to cancel it separately first.
          </P>
          <P>
            Before 22 September 2026 that was not the case, and a subscription
            could carry on being charged after the account was deleted. If that happened
            to you, email us at <a href="mailto:privacy@mathsense.net" style={styles.link}>privacy@mathsense.net</a> and
            we will cancel it and refund anything taken after the deletion.
          </P>
        </Section>

        <Section title="8. Your rights">
          <P>Under UK GDPR, you have the right to:</P>
          <Ul items={[
            'Access the personal data we hold about you',
            'Correct inaccurate data',
            'Delete your account and all associated data',
            'Restrict how we process your data',
            'Object to processing based on legitimate interests',
            'Withdraw your consent to reminder emails',
            'Data portability (receive your data in a machine-readable format)',
          ]} />
          <P>To exercise any of these rights, contact us at <a href="mailto:privacy@mathsense.net" style={styles.link}>privacy@mathsense.net</a>. We will respond within one month.</P>
          <P>If you are a student aged under 18, a parent or guardian with parental responsibility may also exercise these rights on your behalf.</P>
        </Section>

        <Section title="9. Security">
          <P>We take the security of your data seriously. Our measures include:</P>
          <Ul items={[
            'All data is encrypted in transit (HTTPS/TLS)',
            'Every database table is protected by row-level security, so access is enforced by the database itself rather than only by the website',
            'Authentication is handled by Supabase with industry-standard protections',
            'A teacher can only reach a student’s record through a class they own, and only while that student is an active member of it. Leaving the class ends that access.',
            'Anywhere the site reads across accounts, it runs on our server, checks who is asking, and returns only the named fields it needs',
          ]} />
        </Section>

        <Section title="10. Complaints">
          <P>If you have a concern about how we handle your personal data, please contact us first at <a href="mailto:privacy@mathsense.net" style={styles.link}>privacy@mathsense.net</a> and we will aim to resolve it promptly.</P>
          <P>Our full complaints procedure is available at <a href="/privacy/complaints" style={styles.link}>mathsense.net/privacy/complaints</a>.</P>
          <P>If you are not satisfied with our response, you have the right to lodge a complaint with the Information Commissioner's Office (ICO):</P>
          <Ul items={[
            'Website: ico.org.uk',
            'Helpline: 0303 123 1113',
          ]} />
        </Section>

        <Section title="11. Changes to this notice">
          <P>We may update this privacy notice from time to time. We will notify registered users of any significant changes by email. The current version will always be available at mathsense.net/privacy.</P>
          <SubHeading>What changed in version 1.7 (1 January 2027)</SubHeading>
          <P>We checked this notice against how Mathsense works today. Some of it was wrong or out of date.</P>
          <Ul items={[
            'Messages to us. We said Resend, in the United States, never receives your address unless you opted in to reminders. That was wrong: it also carries messages sent through our contact, feedback and question-report forms.',
            'Class invitations. Teachers can invite people by email. We had not said so, or that Brevo sends those emails.',
            'Usage statistics. We said these are never linked to your account. That was wrong for messages, question reports, reminder emails and subscriptions, which are recorded with your account’s reference number.',
            'You can now turn usage statistics off, using the switch in section 3, and we delete them after six months. Before this there was no switch and no limit.',
            'Adverts. After removing Google Analytics we were still storing the click number Google adds to its adverts. We have stopped, and have deleted the ones we held.',
            'Deleting your account. Some records with your account’s reference number, and invitations to your address, used to be left behind. They are now deleted too.',
            'Class sessions. We also record which common mistake a wrong answer matches, and how many parts of a question were right. A session started late in the day can last until the end of the next day.',
            'We now list the course you are studying, common mistakes, finished lessons and the learning track, explain what we hold about parents, and say how data handled in the United States is protected.',
          ]} />
          <details>
          <summary style={styles.summary}>Changes in earlier versions</summary>
          <P>These describe the notice as it was at the time. Where they differ from the sections above, the sections above are correct.</P>
          <SubHeading>What changed in version 1.6 (20 October 2026)</SubHeading>
          <P>
            Added <strong>class sessions</strong>, a way for a teacher to run a lesson with no
            pupil accounts at all: pupils join with a code and a first name. Because no account
            is created, this is the one part of Mathsense with no 13+ requirement, and the school
            rather than Mathsense is the controller of what it produces. Sections 2, 3, 4 and 7
            now say what is collected, on what basis, and when it is deleted — which is the same
            day, automatically.
          </P>
          <SubHeading>What changed in version 1.5 (10 October 2026)</SubHeading>
          <P>We removed Google Analytics. This is a change in your favour, so it is worth being specific about what has gone.</P>
          <Ul items={[
            'No website usage data is sent to Google any more, and none is sent to any other analytics company. Google Analytics was the only third party that received anything about how you use Mathsense.',
            'The link between our analytics and our Google Ads account is gone with it, so your use of Mathsense is no longer measured against our advertising.',
            'The cookie banner has gone too. It existed only to ask about Google Analytics, and with nothing to ask about there is no reason to keep interrupting you. There is now no third-party cookie on Mathsense at all.',
            'We still keep our own product analytics — which pages were opened and which actions were taken — against an identifier that lives only in the current browser tab. That stays in our database in the United Kingdom, is never linked to your account, and never goes to anyone else. Section 3 describes it.',
            'We now also record the name of the website you arrived from, if you followed a link to us — “google.com”, say. Google Analytics used to tell us this and no longer does, and it is how we tell whether people are finding Mathsense by searching or because somebody shared it. It is the site’s name only. We never record which page you came from, and never anything you typed into a search.',
            'If your browser still holds cookies Google set while analytics were on, nothing is being sent to them any more. You can clear them in your browser settings for this site.',
          ]} />
          <P>Taken together with version 1.3: everything we store about you is now in the United Kingdom, apart from your email address reaching the United States when we send you a practice reminder you asked for.</P>
          <SubHeading>What changed in version 1.4 (2 October 2026)</SubHeading>
          <P>We changed how our password reset and sign-up confirmation emails are sent.</P>
          <Ul items={[
            'These emails now go through Brevo, a French company with servers in the European Union. Before this, they were sent by Supabase and we could not tell you where from.',
            'Brevo receives your email address in order to send you the message. It never receives your practice or your results.',
            'Brevo runs on infrastructure that includes Google Cloud and Cloudflare, which are United States companies. Your data is stored in the EU, and those transfers are covered by standard contractual clauses. We would rather tell you that than leave it out.',
            'Practice reminders are unchanged and still go through Resend, in the United States, and only if you opted in to them.',
          ]} />
          <SubHeading>What changed in version 1.3 (23 September 2026)</SubHeading>
          <P>We checked where each of the companies in section 6 actually keeps data, rather than relying on what we had written down before. Two things were wrong and one was missing.</P>
          <Ul items={[
            'Resend, which sends our practice reminders, stores its data in the United States. We had not said so. If you have opted in to reminders, it means your email address is held there. It never receives your practice or your results, and if you have not opted in it never receives your address at all.',
            'We had also said Resend sends your password reset and confirmation emails. It does not — those come from Supabase, as part of the sign-in service.',
            'Supabase, our database, is in London. We had described it as “EU West”, which was vaguer than the truth.',
            'Upstash, which does our rate limiting, is in London. We had not said where it was.',
          ]} />
          <P>Taken together: everything we store about you is in the United Kingdom, apart from your email address reaching the United States when we send you a message, and the optional analytics described in section 3.</P>
          <SubHeading>What changed in version 1.2 (22 September 2026)</SubHeading>
          <P>Version 1.1 was written in May 2026 and was not revised while the service changed. This version corrects it. We are recording the changes rather than making them quietly, because one of them tells you something about your data that the previous version got wrong.</P>
          <Ul items={[
            'Mini-exams. Version 1.1 said a teacher can never see the answers you type. That is true of practice and was wrong about mini-exams, which a teacher of your class can open and read in full. Section 6 now says so.',
            'We also now say plainly that a teacher who you share with sees practice from before you joined their class, not only practice since.',
            'Google sign-in is now listed in section 6. It was missing, and it means Google knows you use Mathsense and passes us your name and email address.',
            'Section 3 now lists everything we hold, including mini-exam papers and payment references. The old list was incomplete.',
            'Rate limiting: we now say plainly that this briefly holds your IP address, rather than calling it a request identifier.',
            'Advertising. Version 1.1 said we do not share your data with advertisers. Our Google Analytics account is linked to our Google Ads account, so that was not accurate about website usage data, and sections 3, 4 and 6 now say what actually happens. Your practice and results have never been part of it, and still are not.',
            'Deleting your account now cancels any paid subscription too. Before this version it did not, and a subscription could carry on being charged after the account was gone. Section 7 says what to do if that happened to you.',
            'You can now turn analytics off again after turning it on, using the switch in section 3. Before this version there was no way to change your mind. Declining is also remembered now, instead of the banner asking again on every visit.',
            'Section 9 described access as being limited to the teacher who created an assessment. That was out of date; access now runs through class membership, and section 9 describes what actually happens.',
          ]} />
          </details>
          <P>Last updated: 1 January 2027</P>
        </Section>

      </div>
    </main>
    </>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={styles.section}>
      <h2 style={styles.sectionTitle}>{title}</h2>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return <h3 style={styles.subHeading}>{children}</h3>
}

function P({ children }: { children: React.ReactNode }) {
  return <p style={styles.p}>{children}</p>
}

function Ul({ items }: { items: string[] }) {
  return (
    <ul style={styles.ul}>
      {items.map((item, i) => <li key={i} style={styles.li}>{item}</li>)}
    </ul>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    background: '#f4f6f8',
    minHeight: `calc(100vh - ${SITE_NAV_HEIGHT})`,
    padding: '40px 20px',
  },
  container: {
    maxWidth: '720px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '0',
  },
  header: {
    marginBottom: '32px',
  },
  title: {
    fontSize: '28px',
    fontWeight: '700',
    color: '#111827',
    margin: '0 0 6px',
  },
  subtitle: {
    fontSize: '16px',
    color: '#6b7280',
    margin: '0 0 4px',
  },
  meta: {
    fontSize: '13px',
    color: '#9ca3af',
    margin: 0,
  },
  section: {
    borderTop: '1px solid #e5e5e5',
    padding: '24px 0',
  },
  sectionTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#111827',
    margin: '0 0 12px',
  },
  subHeading: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#374151',
    margin: '16px 0 6px',
  },
  sectionBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  p: {
    fontSize: '14px',
    color: '#374151',
    lineHeight: '1.7',
    margin: '0 0 8px',
  },
  ul: {
    margin: '0 0 8px',
    paddingLeft: '20px',
  },
  li: {
    fontSize: '14px',
    color: '#374151',
    lineHeight: '1.7',
    marginBottom: '4px',
  },
  summary: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#374151',
    cursor: 'pointer',
    margin: '8px 0',
  },
  link: {
    color: '#2563eb',
    textDecoration: 'underline',
  },
}
