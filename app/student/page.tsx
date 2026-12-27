'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  colors, font,
  pageContainer, narrowCard, pageTitle,
  primaryButton, inputStyle, labelStyle, errorBox,
} from '../../lib/styles'
import { signIn, signUpStudent, signOut, getStudentProfile, migratePendingPractice } from '../../lib/auth'
import { safeNext } from '../../lib/invitations'
import { supabase } from '../../lib/supabase'
import { trackEvent } from '../../lib/analytics'
import { GoogleButton } from '../../components/GoogleButton'

type Mode = 'login' | 'signup'

function StudentAuthPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = safeNext(searchParams.get('next'))
  // A CTA that says "sign up" has to land on a SIGNUP form. Both the practice
  // nudge and the homepage demo prompt linked to a bare /student, which renders
  // the login form with the signup toggle below it — under the submit button and
  // the forgot-password link. Measured over the 90 days to 2026-09-13: of the 10
  // students who chose "Sign up with email" from the practice nudge, ZERO ever
  // reached the signup form (no signup_start fired). Google, which needs no form,
  // converted 17 of 30 over the same period.
  //
  // Mirrors the pending_diagnostic rule below: when the intent is known, open on
  // it. Both only ever switch TO signup, so they compose.
  const [mode, setMode] = useState<Mode>(searchParams.get('mode') === 'signup' ? 'signup' : 'login')

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [confirmed13, setConfirmed13] = useState(false)
  const [emailReminders, setEmailReminders] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [confirmationSent, setConfirmationSent] = useState(false)

  // Track signup_start once — fires when the user first switches to signup mode,
  // whether manually or automatically (post-diagnostic nudge).
  const signupTracked = useRef(false)
  useEffect(() => {
    if (mode === 'signup' && !signupTracked.current) {
      signupTracked.current = true
      trackEvent('signup_start')
    }
  }, [mode])

  useEffect(() => {
    getStudentProfile().then(async profile => {
      if (profile) {
        await migratePendingPractice(profile.id)
        // An invitation link that bounced through here is the destination; it is
        // why they came, and the dashboard would lose it.
        router.push(next ?? '/student/dashboard')
      }
    }).catch(() => { /* could not check; the sign-in form still works */ })
    // If the student came here after completing an anonymous diagnostic,
    // nudge them toward creating an account rather than logging in.
    if (typeof window !== 'undefined' && localStorage.getItem('pending_diagnostic')) {
      setMode('signup')
    }
  }, [])

  function reset() {
    setError(null)
    setDisplayName('')
    setPassword('')
    setConfirmPassword('')
    setConfirmed13(false)
    setEmailReminders(false)
  }

  async function handleSubmit() {
    setError(null)

    if (mode === 'signup') {
      if (!displayName.trim()) { setError('Please enter your name.'); return }
      if (password !== confirmPassword) { setError('Passwords do not match.'); return }
      if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
      if (!confirmed13) { setError('You must confirm you are aged 13 or over to create an account.'); return }
    } else {
      if (password.length < 1) { setError('Please enter your password.'); return }
    }

    setLoading(true)
    try {
      if (mode === 'signup') {
        trackEvent('signup_submit', { email_reminders: emailReminders })
        await signUpStudent(email, password, displayName.trim(), emailReminders)
        trackEvent('signup_success')
        setConfirmationSent(true)
      } else {
        await signIn(email, password)
        const profile = await getStudentProfile()
        if (profile) {
          // Carry over anything they practised, or placement-tested, anonymously.
          // The stores live in localStorage so they survive the email-confirmation
          // flow (user closes the tab, confirms, then comes back later).
          const { placement } = await migratePendingPractice(profile.id)

          if (placement > 0) {
            trackEvent('login_success', { had_pending_diagnostic: true })
            // Go straight to dashboard — they just did the placement test
            router.push(next ?? '/student/dashboard')
          } else {
            // Send first-time users to the diagnostic so their profile is built immediately
            const { data: attempts } = await supabase
              .from('practice_attempts')
              .select('id')
              .eq('student_id', profile.id)
              .limit(1)
            const isNewUser = !attempts || attempts.length === 0
            trackEvent('login_success', { new_user: isNewUser })
            router.push(next ?? (isNewUser ? '/student/diagnostic' : '/student/dashboard'))
          }
        } else {
          // Signed in but no student account — likely a teacher using the wrong login
          await signOut()
          setError('No student account found for this email. If you are a teacher, use the teacher login instead.')
        }
      }
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  if (confirmationSent) {
    const hasPendingDiagnostic = typeof window !== 'undefined' && !!localStorage.getItem('pending_diagnostic')
    return (
      <main style={pageContainer}>
        <div style={narrowCard}>
          <h1 style={pageTitle}>Check your email</h1>
          <p style={{ fontSize: font.base, color: colors.textSecondary, margin: 0, lineHeight: '1.6' }}>
            We&apos;ve sent a confirmation link to <strong>{email}</strong>.
            Click it to activate your account, then log in here —{' '}
            {hasPendingDiagnostic
              ? 'your diagnostic results will be saved to your account automatically.'
              : 'you\'ll go straight to your diagnostic.'}
          </p>
          <button
            onClick={() => { setMode('login'); setConfirmationSent(false) }}
            style={primaryButton}
          >
            Back to log in
          </button>
        </div>
      </main>
    )
  }

  return (
    <main style={pageContainer}>
      <div style={narrowCard}>
        <div>
          <h1 style={pageTitle}>Mathsense</h1>
          <p style={{ fontSize: font.base, color: colors.textSecondary, margin: '4px 0 0' }}>
            {mode === 'signup' ? 'Create a student account' : 'Log in to your account'}
          </p>
        </div>

        <GoogleButton role="student" />

        {mode === 'signup' && (
          <div style={styles.field}>
            <label style={labelStyle}>Your name</label>
            <input
              type="text"
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              style={inputStyle}
              placeholder="e.g. Jamie Smith"
              autoComplete="name"
            />
          </div>
        )}

        <div style={styles.field}>
          <label style={labelStyle}>Email address</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            style={inputStyle}
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>

        <div style={styles.field}>
          <label style={labelStyle}>Password</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            style={inputStyle}
            placeholder="••••••••"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            onKeyDown={e => mode === 'login' && e.key === 'Enter' && handleSubmit()}
          />
        </div>

        {mode === 'signup' && (
          <>
            <div style={styles.field}>
              <label style={labelStyle}>Confirm password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                style={inputStyle}
                placeholder="••••••••"
                autoComplete="new-password"
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              />
            </div>

            <label style={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={confirmed13}
                onChange={e => setConfirmed13(e.target.checked)}
                style={{ marginRight: '8px', flexShrink: 0 }}
              />
              <span style={{ fontSize: font.base, color: colors.textSecondary, lineHeight: '1.5' }}>
                I confirm I am aged 13 or over. By creating an account I agree to the{' '}
                <a href="/terms" style={styles.link}>Terms of Service</a> and{' '}
                <a href="/privacy" style={styles.link}>Privacy Notice</a>.
              </span>
            </label>

            {/* Opt-in (unticked by default) — practice-reminder emails. Separate
                from the 13+ consent so it's a genuine, granular opt-in. */}
            <label style={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={emailReminders}
                onChange={e => setEmailReminders(e.target.checked)}
                style={{ marginRight: '8px', flexShrink: 0 }}
              />
              <span style={{ fontSize: font.base, color: colors.textSecondary, lineHeight: '1.5' }}>
                Email me occasional reminders to keep practising. You can turn these
                off any time.
              </span>
            </label>
          </>
        )}

        {error && <p style={errorBox}>{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={loading || !email || !password || (mode === 'signup' && (!displayName || !confirmPassword || !confirmed13))}
          style={{
            ...primaryButton,
            opacity: loading || !email || !password || (mode === 'signup' && (!displayName || !confirmPassword || !confirmed13)) ? 0.6 : 1,
          }}
        >
          {loading ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Log in'}
        </button>

        {mode === 'login' && (
          <button
            onClick={() => router.push('/auth/reset')}
            style={styles.textButton}
          >
            Forgot your password?
          </button>
        )}

        <button
          onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); reset() }}
          style={{ ...styles.textButton, color: colors.primary }}
        >
          {mode === 'signup'
            ? 'Already have an account? Log in'
            : "Don't have an account? Sign up"}
        </button>

        <p style={{ fontSize: font.sm, color: colors.textHint, margin: 0, textAlign: 'center' }}>
          Are you a teacher?{' '}
          <a href="/auth" style={styles.link}>Teacher login</a>
        </p>
      </div>
    </main>
  )
}

/**
 * useSearchParams needs a Suspense boundary in the app router. Same wrapper
 * shape as app/practice/question/[id]/page.tsx.
 */
export default function StudentAuthPageWrapper() {
  return (
    <Suspense fallback={<main style={pageContainer}><div style={narrowCard}><p>Loading…</p></div></main>}>
      <StudentAuthPage />
    </Suspense>
  )
}

const styles: Record<string, React.CSSProperties> = {
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'flex-start',
    cursor: 'pointer',
  },
  textButton: {
    background: 'none',
    border: 'none',
    color: colors.textSecondary,
    fontSize: font.base,
    cursor: 'pointer',
    padding: '0',
    textAlign: 'center' as const,
  },
  link: {
    color: colors.primary,
    textDecoration: 'underline',
  },
}
