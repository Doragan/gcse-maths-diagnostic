/**
 * Per-route <title> and description for the pages crawlers and link previews read.
 *
 * Until this existed every page served the SAME title and description in its
 * server HTML (the root layout's), because almost every page is a client component
 * and cannot export metadata, and titles were set in the browser afterwards from
 * lib/pageTitles.ts. A crawler that does not run JavaScript, an AI assistant
 * fetching a page, and a pasted link's preview all saw "Mathsense — GCSE Maths
 * practice with instant feedback" for a briefing, an investigation and the
 * homepage alike.
 *
 * These helpers are pure (data in, Metadata out) and are used from small SERVER
 * layouts, the same pattern as app/practice/layout.tsx. The text is built from
 * the same registries the pages render from, so a new briefing or investigation
 * gets its own title and description with no change here.
 */

import type { Metadata } from 'next'
import { skillsById } from '../skills/skillGraph'
import { examplePath, investigatePath, skillPath, slugToSkillId } from '../skills/slug'
import { briefedSkillIds, getBriefing } from '../../data/skillBriefings'
import { getInvestigation } from '../../data/investigations'
import { getWorkedExample } from '../../data/workedExamples'
import { TUTOR_PLAN } from '../tutorPlan'

export const SITE_NAME = 'Mathsense'

/** Search results show about this much; longer is cut mid-thought. */
export const DESCRIPTION_MAX = 160

/**
 * Investigation prose carries three bits of markup (see the MARKUP note in
 * app/skill/[slug]/investigate/page.tsx): *italics*, {P/100} fractions and
 * 27^{⅔} powers. None belongs in a description, so they are written out plainly.
 */
export function plainText(text: string): string {
  return text
    .replace(/\^\{([^{}]+)\}/g, '^$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\{([^{}/]+)\/([^{}/]+)\}/g, '$1/$2')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Cut at a word boundary, with an ellipsis, so a long sentence is not sliced mid-word. */
function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text
  const room = text.slice(0, max - 1)
  const space = room.lastIndexOf(' ')
  return (space > max * 0.6 ? room.slice(0, space) : room).replace(/[\s,;:—-]+$/, '') + '…'
}

/**
 * The opening of `text` as a description: whole sentences while they fit in
 * `max`. The first sentence is always kept; if even that is too long it is cut at
 * a word.
 */
export function describe(text: string, max = DESCRIPTION_MAX): string {
  const sentences = plainText(text).split(/(?<=[.!?])\s+/).filter(Boolean)
  if (sentences.length === 0) return ''
  let out = sentences[0]
  if (out.length > max) return cutAtWord(out, max)
  for (const next of sentences.slice(1)) {
    if (`${out} ${next}`.length > max) break
    out = `${out} ${next}`
  }
  return out
}

/** `base` plus the first of `tails` that still fits in `max`; just `base` if none does. */
export function withTail(base: string, tails: readonly string[], max = DESCRIPTION_MAX): string {
  const b = describe(base, max)
  for (const tail of tails) {
    const joined = `${b} ${tail}`
    if (joined.length <= max) return joined
  }
  return b
}

/**
 * Title, description, and the matching link-preview tags.
 *
 * openGraph and twitter are set here, not left to the root layout, because a
 * nested segment's metadata REPLACES the parent's openGraph/twitter objects
 * rather than merging field by field. Left alone, a shared link to an
 * investigation would preview with the generic homepage title. The brand suffix
 * is written into all three titles by hand, and the <title> is set as `absolute`:
 * the root `title.template` only reaches the <title> element, and it does not
 * reach a layout nested under another layout that sets a plain-string title
 * (a string resets the template), which is exactly where the investigation page
 * sits. Found on the dev server: that page's <title> came out without the suffix.
 */
export function buildPageMetadata(opts: {
  title: string
  description: string
  /** Path from the site root, resolved against metadataBase. Set it where one page has several URL spellings. */
  canonical?: string
}): Metadata {
  const { title, description, canonical } = opts
  const shown = `${title} — ${SITE_NAME}`
  return {
    title: { absolute: shown },
    description,
    ...(canonical ? { alternates: { canonical } } : {}),
    openGraph: { type: 'website', siteName: SITE_NAME, title: shown, description, images: [SHARE_IMAGE] },
    twitter: { card: 'summary_large_image', title: shown, description, images: [SHARE_IMAGE.url] },
  }
}

/**
 * The site's share card (app/opengraph-image.tsx). A nested segment that sets its
 * own openGraph/twitter loses the root's file-based image along with the rest of
 * the object, so every page that sets those must name it again. The route serves
 * the same image with or without the cache-busting query Next adds to the root tag.
 */
const SHARE_IMAGE = { url: '/opengraph-image', width: 1200, height: 630, alt: 'Mathsense — GCSE Maths practice with instant feedback' }

/** A slug that is not a page: nothing worth indexing, and no title of its own to claim. */
const NOT_A_PAGE: Metadata = { robots: { index: false, follow: true } }

// ── /skill/[slug] ──────────────────────────────────────────────────────────────

const BRIEFING_TAILS = [
  'GCSE maths exam briefing: spot it, do it, check it.',
  'GCSE maths exam briefing.',
] as const

export function briefingMetadata(slug: string): Metadata {
  const skillId = slugToSkillId(slug)
  const skill = skillId ? skillsById[skillId] : undefined
  const briefing = skillId ? getBriefing(skillId) : null
  // The route renders a "no briefing yet" state for a real skill without one,
  // and slugToSkillId also accepts underscore and upper-case spellings of a slug.
  if (!skillId || !skill || !briefing) return NOT_A_PAGE
  return buildPageMetadata({
    title: `${skill.name}: GCSE maths exam briefing`,
    description: withTail(briefing.summary, BRIEFING_TAILS),
    // /skill/Ratio and /skill/ratio are the same page; say which one counts.
    canonical: skillPath(skillId),
  })
}

// ── /skill/[slug]/investigate ──────────────────────────────────────────────────

export function investigationMetadata(slug: string): Metadata {
  const skillId = slugToSkillId(slug)
  const skill = skillId ? skillsById[skillId] : undefined
  const investigation = skillId ? getInvestigation(skillId) : null
  if (!skillId || !skill || !investigation) return NOT_A_PAGE
  return buildPageMetadata({
    title: `${investigation.title}: interactive investigation`,
    description: describe(investigation.outcomes.lead),
    canonical: investigatePath(skillId),
  })
}

// ── /skill/[slug]/example ──────────────────────────────────────────────────────

export function workedExampleMetadata(slug: string): Metadata {
  const skillId = slugToSkillId(slug)
  const skill = skillId ? skillsById[skillId] : undefined
  const workedExample = skillId ? getWorkedExample(skillId) : null
  if (!skillId || !skill || !workedExample) return NOT_A_PAGE
  return buildPageMetadata({
    title: `${workedExample.title}: worked examples`,
    description: describe(workedExample.lead),
    canonical: examplePath(skillId),
  })
}

// ── static routes ──────────────────────────────────────────────────────────────

/** The count comes from the registry, never typed in: a hardcoded one drifts (see app/Landing.tsx). */
export function skillsIndexMetadata(): Metadata {
  const n = briefedSkillIds().length
  return buildPageMetadata({
    title: 'Every GCSE maths skill, with exam tips and lessons',
    description: describe(
      `Every skill on the GCSE maths course. ${n} ${n === 1 ? 'has' : 'have'} exam tips so far: `
      + 'how to spot the question, what it gets confused with, and how to check yourself.',
    ),
  })
}

export function aboutMetadata(): Metadata {
  return buildPageMetadata({
    title: 'About: GCSE maths practice that names the mistake',
    description:
      'GCSE maths practice that tells you which mistake you made, with interactive lessons, '
      + 'exam briefings and tools for teachers and tutors.',
  })
}

export function forTeachersMetadata(): Metadata {
  return buildPageMetadata({
    title: 'For teachers and tutors: free GCSE maths tools',
    description:
      'Free for teachers and tutors: live class sessions with no pupil logins, self-marking homework '
      + `and feedback sheets. ${TUTOR_PLAN.price} a ${TUTOR_PLAN.period} covers ${TUTOR_PLAN.coveredSeats} students.`,
  })
}
