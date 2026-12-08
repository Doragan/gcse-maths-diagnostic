'use client'

/**
 * The end of the signed-out preview (lib/skills/lessonPreview.ts): shown in
 * place of "Next section" once a signed-out visitor has finished a preview
 * section and the next one is not in it.
 *
 * It only ever appears after a section is DONE, so the only people who see it
 * are the ones who engaged: on 2026-12-08, 28 of 153 lesson visits got that
 * far. Nobody is asked anything at the door.
 *
 * Both buttons leave a note so the dashboard can bring them back to the
 * section they were about to open (see RESUME_LESSON_KEY).
 */

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { trackEvent } from '../../../../lib/analytics'
import { RESUME_LESSON_KEY, resumeNote } from '../../../../lib/skills/lessonPreview'
import { colors, font, radius, primaryButton, secondaryButton } from '../../../../lib/styles'

export default function LessonGate({ skillId, section, sectionTitle }: {
  skillId: string
  /** The 0-based section they were about to open. */
  section: number
  sectionTitle: string
}) {
  const shown = useRef(false)
  useEffect(() => {
    if (shown.current) return
    shown.current = true
    trackEvent('lesson_gate_shown', { skill: skillId, stage: section + 1 })
  }, [skillId, section])

  function leaveNote(choice: 'signup' | 'login') {
    try { localStorage.setItem(RESUME_LESSON_KEY, resumeNote(skillId, section, Date.now())) } catch { /* private mode */ }
    trackEvent(choice === 'signup' ? 'lesson_gate_signup_clicked' : 'lesson_gate_login_clicked', {
      skill: skillId, stage: section + 1,
    })
  }

  return (
    <div style={box} role="region" aria-label="Free account needed">
      <p style={{ fontSize: font.lg, fontWeight: 700, color: colors.textPrimary, margin: '0 0 6px' }}>
        That&rsquo;s the free preview.
      </p>
      <p style={{ fontSize: font.base, color: colors.textSecondary, margin: '0 0 14px', lineHeight: 1.6 }}>
        {`Next is section ${section + 1}, ${sectionTitle.toLowerCase()}. A free account opens the rest of this lesson and every other one. No card needed, and your dashboard will bring you back here.`}
      </p>
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <Link
          href="/student?mode=signup"
          onClick={() => leaveNote('signup')}
          style={{ ...primaryButton, width: 'auto', display: 'inline-block', textDecoration: 'none' }}
        >
          Create a free account →
        </Link>
        <Link
          href="/student"
          onClick={() => leaveNote('login')}
          style={{ ...secondaryButton, width: 'auto', display: 'inline-block', textDecoration: 'none' }}
        >
          Log in
        </Link>
      </div>
    </div>
  )
}

const box: React.CSSProperties = {
  flexBasis: '100%',
  background: colors.cardAlt,
  border: `1px solid ${colors.primary}`,
  borderRadius: radius.lg,
  padding: '16px 18px',
}
