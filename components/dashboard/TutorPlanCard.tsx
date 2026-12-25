'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { trackEvent } from '../../lib/analytics'
import { TUTOR_PLAN, coverSummary, type TutorPlanStatus } from '../../lib/tutorPlan'
import { colors, font, radius, card, primaryButton, secondaryButton, sectionTitle } from '../../lib/styles'

// ─────────────────────────────────────────────────────────────────────────────
// The tutor plan on the teacher dashboard (docs/audit/36, B5).
//
// Not bought: a quiet offer. Every teacher tool stays free; the plan gives up
// to 12 of the teacher's students the full student plan.
// Bought: how many are covered, who isn't, and Manage billing.
//
// Never shown to students (B5). Hidden entirely if the status can't be read:
// a teacher dashboard must not break over a sales card.
// ─────────────────────────────────────────────────────────────────────────────

async function authHeader(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession()
  return session ? { Authorization: `Bearer ${session.access_token}` } : {}
}

export default function TutorPlanCard() {
  const [status, setStatus] = useState<TutorPlanStatus | null>(null)
  const [justBought] = useState(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tutor') === 'started')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The checkout refused because a plan already exists, usually one whose last
  // payment failed. Offer the page where the card can be changed.
  const [hasPlan, setHasPlan] = useState(false)

  useEffect(() => {
    authHeader()
      .then(headers => fetch('/api/tutor/plan', { headers }))
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d && typeof d.state === 'string') {
          setStatus(d as TutorPlanStatus)
          if (d.state === 'none') trackEvent('tutor_offer_shown')
        }
      })
      .catch(() => {})
  }, [])

  async function startCheckout() {
    setBusy(true)
    setError(null)
    trackEvent('tutor_checkout_started')
    try {
      const res = await fetch('/api/stripe/tutor-checkout', { method: 'POST', headers: await authHeader() })
      const data = await res.json().catch(() => ({}))
      if (data.url) { window.location.href = data.url; return }
      setError(data.error ?? 'Something went wrong. Please try again.')
      setHasPlan(data.code === 'ALREADY_SUBSCRIBED')
    } catch {
      setError('Something went wrong. Please try again.')
    }
    setBusy(false)
  }

  async function openPortal() {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST', headers: await authHeader() })
      const data = await res.json().catch(() => ({}))
      if (data.url) { window.location.href = data.url; return }
      setError(data.error ?? 'Could not open billing. Please try again.')
    } catch {
      setError('Could not open billing. Please try again.')
    }
    setBusy(false)
  }

  if (!status) return null

  const button = { ...primaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }
  const quiet = { ...secondaryButton, width: 'auto', padding: '8px 14px', fontSize: font.base }
  const note = { fontSize: font.sm, color: colors.textSecondary, margin: '6px 0 0', lineHeight: '1.6' }

  if (status.state === 'none') {
    return (
      <div style={card}>
        {justBought ? (
          <p style={{ fontSize: font.base, color: colors.textPrimary, margin: 0, lineHeight: '1.6' }}>
            Payment received. Your students&apos; cover can take a minute to appear here; refresh
            the page if it hasn&apos;t.
          </p>
        ) : (
          <>
            <h2 style={{ ...sectionTitle, margin: 0 }}>Cover your students&apos; practice</h2>
            <p style={note}>
              Everything on this dashboard is free for you. For {TUTOR_PLAN.price} a {TUTOR_PLAN.period},
              up to {TUTOR_PLAN.coveredSeats} of your students get the full student plan: practise any skill
              or whole topic, weak-spot sessions, progress over time, no daily limit on the learning track,
              and unlimited mini-exams. Cancel any time.
            </p>
            <div style={{ marginTop: '12px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' as const }}>
              <button onClick={startCheckout} disabled={busy} style={button}>
                {busy ? 'Opening…' : `Cover them for ${TUTOR_PLAN.price} a ${TUTOR_PLAN.period}`}
              </button>
              {hasPlan && (
                <button onClick={openPortal} disabled={busy} style={quiet}>Manage billing</button>
              )}
            </div>
          </>
        )}
        {error && <p style={{ ...note, color: colors.dangerText }}>{error}</p>}
      </div>
    )
  }

  const until = new Date(status.paidUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div style={card}>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' as const }}>
        <div>
          <h2 style={{ ...sectionTitle, margin: 0 }}>
            {status.state === 'subscribed' ? 'Tutor plan' : 'Your pass'}
          </h2>
          <p style={note}>
            {coverSummary(status)}.{' '}
            {status.state === 'subscribed'
              ? `Renews ${until}.`
              : `Runs to ${until}.`}
          </p>
        </div>
        {status.state === 'subscribed' && (
          <button onClick={openPortal} disabled={busy} style={quiet}>
            {busy ? 'Opening…' : 'Manage billing'}
          </button>
        )}
      </div>

      {status.uncoveredNames.length > 0 && (
        <div style={{
          marginTop: '12px', padding: '10px 12px', borderRadius: radius.md,
          background: colors.cardAlt, border: `1px solid ${colors.border}`,
        }}>
          <p style={{ fontSize: font.sm, color: colors.textPrimary, margin: 0, lineHeight: '1.6' }}>
            Not covered: {status.uncoveredNames.join(', ')}.
          </p>
          <p style={{ ...note, margin: '4px 0 0' }}>
            {`The first ${status.seats} students to join are covered. When a covered student leaves a class, the next in line is covered straight away. To change who is covered, or for more places, `}
            <a href="/contact" style={{ color: colors.primary }}>get in touch</a>.
          </p>
        </div>
      )}
      {error && <p style={{ ...note, color: colors.dangerText }}>{error}</p>}
    </div>
  )
}
