/**
 * The signed-out preview of an interactive lesson (investigation).
 *
 * Decided 2026-12-08: a visitor who is not signed in gets a preview, and a free
 * account opens every lesson in full. Paid adds nothing here, because the paid
 * line is practice (docs/audit/35, D7), and a tutor's students past the twelve
 * covered still need every lesson.
 *
 * The preview is:
 *   - the first section of every lesson, and
 *   - the section a link sent them to (?section=N, docs/audit/33). That is
 *     usually a wrong answer in practice pointing at the section that teaches
 *     the mistake, and closing the help a student was just sent to would be the
 *     worst moment to ask for anything.
 *
 * The sections before an entry section, which a signed-in student may read but
 * need not, are NOT in the preview: only the one they were sent to is.
 *
 * Not in scope, and so never gated:
 *   - anyone signed in at all, teacher or student;
 *   - board mode (?board=1), a teacher's projector view.
 *
 * Enforced only in the browser, the same as the daily pace is for a signed-out
 * visitor (lib/track/dailyPace.ts). That is enough: this is a reason to
 * register at the moment someone is engaged, not a lock on anything secret.
 * The lesson content ships in the page bundle either way.
 */

import type { SectionEntry } from './investigation'

/** Whether section `i` is part of the free preview a signed-out visitor gets. */
export function isPreviewSection(i: number, entry: SectionEntry | null): boolean {
  return i === 0 || (entry !== null && entry.section === i)
}

/**
 * Whether the preview keeps section `i` shut for this visitor.
 *
 * `signedOut` is null while the session is still being read: nothing is shut
 * then. A signed-in visitor sees a section shut for a moment otherwise, and
 * the opposite mistake costs nothing (the gate shows a beat late).
 */
export function previewShut(
  i: number,
  { signedOut, board, entry }: { signedOut: boolean | null; board: boolean; entry: SectionEntry | null },
): boolean {
  return signedOut === true && !board && !isPreviewSection(i, entry)
}

// ─── Coming back after signing up ────────────────────────────────────────────
//
// Signing up goes through an email confirmation or Google, and both land on
// the dashboard, not back here: neither carries a return address. So the gate
// leaves a note on the device, and the student dashboard offers the way back
// (components/track/ResumeLesson.tsx). localStorage, not sessionStorage: the
// confirmation link is often opened in a new tab, or the next day.

export const RESUME_LESSON_KEY = 'resume_lesson'
/** A week: after that "carry on with" is about a visit they will not remember. */
export const RESUME_LESSON_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

export type ResumeLesson = { skillId: string; section: number; at: number }

/** The note to store. `section` is 0-based, like everything else on the page. */
export function resumeNote(skillId: string, section: number, now: number): string {
  return JSON.stringify({ skillId, section, at: now } satisfies ResumeLesson)
}

/** The stored note, or null if there is none, it is malformed or it is stale. */
export function readResumeNote(raw: string | null, now: number): ResumeLesson | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<ResumeLesson>
    if (typeof v.skillId !== 'string' || !v.skillId) return null
    if (!Number.isInteger(v.section) || (v.section as number) < 0) return null
    if (typeof v.at !== 'number' || now - v.at > RESUME_LESSON_MAX_AGE_MS || v.at > now) return null
    return { skillId: v.skillId, section: v.section as number, at: v.at }
  } catch {
    return null
  }
}
