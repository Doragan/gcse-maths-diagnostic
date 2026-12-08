'use client'

/**
 * "Carry on with <lesson>" on the student dashboard, for someone who has just
 * made an account from the end of a lesson's signed-out preview.
 *
 * The lesson's prompt (app/skill/[slug]/investigate/LessonGate.tsx) leaves a
 * note on the device, because neither the email confirmation nor Google sign-in
 * can carry a return address: both land here. This reads it, offers the
 * section they were about to open, and clears it once used or dismissed.
 * Renders nothing when there is no note, which is nearly always.
 */

import { useEffect, useState } from 'react'
import { getInvestigation } from '../../data/investigations'
import { trackEvent } from '../../lib/analytics'
import { RESUME_LESSON_KEY, readResumeNote, type ResumeLesson } from '../../lib/skills/lessonPreview'
import { sectionTitles } from '../../lib/skills/investigation'
import { investigatePath } from '../../lib/skills/slug'
import { colors, font, radius, primaryButton } from '../../lib/styles'

function clear() {
  try { localStorage.removeItem(RESUME_LESSON_KEY) } catch { /* private mode */ }
}

export default function ResumeLesson() {
  const [note, setNote] = useState<ResumeLesson | null>(null)

  // localStorage exists only in the browser, so it is read after mounting.
  useEffect(() => {
    let raw: string | null = null
    try { raw = localStorage.getItem(RESUME_LESSON_KEY) } catch { /* private mode */ }
    const n = readResumeNote(raw, Date.now())
    const inv = n ? getInvestigation(n.skillId) : null
    // A stale, malformed or unknown note is cleared rather than left to retry.
    if (!n || !inv || n.section >= sectionTitles(inv).length) { if (raw) clear(); return }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNote(n)
    trackEvent('lesson_resume_shown', { skill: n.skillId, stage: n.section + 1 })
  }, [])

  if (!note) return null
  const inv = getInvestigation(note.skillId)
  if (!inv) return null
  const href = `${investigatePath(note.skillId)}?section=${note.section + 1}`

  return (
    <div style={box}>
      <p style={{ fontSize: font.sm, fontWeight: 700, color: colors.primary, margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Carry on where you were
      </p>
      <p style={{ fontSize: font.lg, fontWeight: 650, color: colors.textPrimary, margin: '0 0 12px' }}>
        {`${inv.title}: section ${note.section + 1}, ${(sectionTitles(inv)[note.section] ?? '').toLowerCase()}`}
      </p>
      <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
        <a
          href={href}
          onClick={() => { clear(); trackEvent('lesson_resume_clicked', { skill: note.skillId, stage: note.section + 1 }) }}
          style={{ ...primaryButton, width: 'auto', display: 'inline-block', textDecoration: 'none' }}
        >
          Open the lesson →
        </a>
        <button
          onClick={() => { clear(); setNote(null) }}
          style={{ background: 'none', border: 'none', padding: 0, color: colors.textSecondary, fontSize: font.sm, cursor: 'pointer' }}
        >
          Not now
        </button>
      </div>
    </div>
  )
}

const box: React.CSSProperties = {
  background: colors.card,
  border: `1px solid ${colors.primary}`,
  borderRadius: radius.lg,
  padding: '16px 18px',
}
