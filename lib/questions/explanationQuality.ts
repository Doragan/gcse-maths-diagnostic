// ─────────────────────────────────────────────────────────────────────────────
// Heuristic score for "this explanation restates the rule instead of giving the
// reason". Pure and side-effect free: it takes RENDERED text (parameters already
// substituted) so it can be tested without the database. The read-only audit
// that feeds it is scripts/audit-explanation-quality.ts.
//
// The pattern it hunts was found on understanding_straight_line_graphs
// (2026-11-07): the easy questions "explained" by naming the rule they test —
//
//   "Using the equation y = mx + c, c is the y-intercept.
//    So the y-intercept of y = 4x + 7 is 7."
//
// — which teaches a student who did not know the rule nothing, while one of the
// TRAP responses carried the actual reason ("every point on the y-axis has
// x = 0"). The harder questions on the same skill opened with the reason before
// the working ("Parallel lines have the SAME gradient, so…") and were fine.
//
// This is a RANKING aid, not a verdict. A worked step with no reason is often
// exactly right in part (c) of a multi-part question, and a short explanation
// can be a good one. A person reads the top of the list and decides.
// ─────────────────────────────────────────────────────────────────────────────

/** Words and phrases that usually introduce a reason rather than a step. */
const REASON_MARKERS: RegExp[] = [
  /\bbecause\b/i, /\bsince\b/i, /\bso that\b/i, /\bwhich means\b/i,
  /\b(this|that|it) means\b/i, /\bmeans that\b/i, /\bthat(?:'|’)?s why\b/i, /\bthat is why\b/i,
  /\bthe reason\b/i, /\botherwise\b/i, /\beach\b/i, /\bevery\b/i, /\balways\b/i,
  /\bnever\b/i, /\bcannot\b/i, /\bcan(?:'|’)t\b/i, /\bmust\b/i, /\bhas to\b/i,
  /\bhave to\b/i, /\bin other words\b/i, /\bthink of\b/i, /\bimagine\b/i,
  /\bwhatever\b/i, /\bdue to\b/i, /\bso the question is\b/i, /\bwhy\b/i,
  /\bonly\b/i, /\bsame\b/i, /\bkeeps?\b/i, /\bstays?\b/i, /\bdoes not change\b/i,
  /\bdoesn(?:'|’)t change\b/i, /\bremains?\b/i, /\bif you\b/i, /\bwould\b/i,
  /\bmeans\b/i, /\bdifferent\b/i, /\bonce\b/i, /\basks\b/i,
]

/**
 * Openers that name a rule and then apply it. Not wrong on their own — the
 * problem is when nothing else in the explanation says why the rule holds.
 */
const RULE_OPENERS: RegExp[] = [
  /^(using|use|by|apply(ing)?|remember|recall|rule)\b/i,
  /^the (formula|rule|equation|method) (is|for)\b/i,
  /^(to (find|work out|calculate))\b/i,
  /\busing (the )?(formula|rule|equation|identity|fact)\b/i,
  /\b(formula|rule) (is|says)\b/i,
]

export type ExplanationInput = {
  /** Rendered explanation, HTML allowed. */
  explanation: string
  /** Rendered trap responses, HTML allowed, in authored order. */
  trapResponses: string[]
  /** 1–5; null treated as 3. */
  difficulty: number | null
}

export type ExplanationSignals = {
  proseWords: number
  numericShare: number
  hasReason: boolean
  reasonBeforeWorking: boolean
  ruleOpener: boolean
  /** Index of the first trap whose response carries a reason the explanation lacks. */
  reasonTrap: number | null
  /** Index of a trap response much longer than the explanation. */
  longerTrap: number | null
}

export type ExplanationScore = {
  score: number
  signals: ExplanationSignals
  /** Short human-readable labels for the signals that fired. */
  flags: string[]
}

export function toPlain(html: string): string {
  return (html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n')
    .replace(/<sup>([^<]*)<\/sup>/gi, '^$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&times;/g, '×').replace(/&divide;/g, '÷').replace(/&minus;/g, '−')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

/** Words of two or more letters — what a student reads as sentences. */
export function proseWordCount(text: string): number {
  return (text.match(/[A-Za-z’']{2,}/g) ?? []).length
}

/** Share of tokens that are numbers, operators or single letters (i.e. working). */
export function numericShare(text: string): number {
  const tokens = text.split(/\s+/).filter(Boolean)
  if (!tokens.length) return 0
  const mathy = tokens.filter(t => /\d/.test(t) || /^[=+\-−×÷*/^()<>≤≥±√%£$:,.]+$/.test(t) || /^[A-Za-z][²³]?[.,]?$/.test(t))
  return mathy.length / tokens.length
}

export function hasReasonMarker(text: string): boolean {
  return REASON_MARKERS.some(r => r.test(text))
}

/** A line is "working" when it carries an equals sign or is mostly numbers. */
function isWorkingLine(line: string): boolean {
  return /=/.test(line) || numericShare(line) >= 0.5
}

/**
 * Does a reason appear before the first line of working? Reasons in the same
 * line as the working count when they come before its first "=".
 */
export function reasonBeforeWorking(text: string): boolean {
  const lines = text.split(/\n|(?<=[.!?])\s+(?=[A-Z])/).map(l => l.trim()).filter(Boolean)
  for (const line of lines) {
    if (isWorkingLine(line)) {
      const head = line.split('=')[0]
      return hasReasonMarker(head)
    }
    if (hasReasonMarker(line)) return true
  }
  return false
}

/**
 * Score at which a question counts as flagged. Calibrated on the three
 * rewritten understanding_straight_line_graphs explanations: the old wording
 * ("Using the equation y = mx + c, c is the y-intercept. So…") scores about 8,
 * the rewrites score 0. Most of the bank's bare-working explanations land 5–8,
 * so a lower bar flags the majority of the bank and stops being a to-do list.
 */
export const FLAG_SCORE = 7

const DIFFICULTY_WEIGHT: Record<number, number> = { 1: 1.4, 2: 1.25, 3: 1, 4: 0.85, 5: 0.75 }

export function scoreExplanation(input: ExplanationInput): ExplanationScore {
  const text = toPlain(input.explanation)
  const traps = input.trapResponses.map(toPlain)
  const proseWords = proseWordCount(text)
  const share = numericShare(text)
  const hasReason = hasReasonMarker(text)
  const before = hasReason && reasonBeforeWorking(text)
  const firstLine = text.split(/\n/)[0] ?? ''
  const ruleOpener = RULE_OPENERS.some(r => r.test(firstLine))

  let reasonTrap: number | null = null
  let longerTrap: number | null = null
  traps.forEach((t, i) => {
    if (reasonTrap === null && !hasReason && hasReasonMarker(t) && proseWordCount(t) >= 8) reasonTrap = i
    const tw = proseWordCount(t)
    if (longerTrap === null && tw >= 15 && tw > proseWords * 1.5) longerTrap = i
  })

  let raw = 0
  const flags: string[] = []
  if (!hasReason) { raw += 3; flags.push('no reason word') }
  else if (!before) { raw += 1; flags.push('reason only after working') }
  if (ruleOpener) { raw += 1.5; flags.push('opens by naming a rule') }
  if (share >= 0.4) { raw += 1.5 * Math.min(1, (share - 0.4) / 0.3 + 0.5); flags.push(`${Math.round(share * 100)}% working`) }
  if (proseWords < 12) { raw += 1.5; flags.push(`${proseWords} prose words`) }
  else if (proseWords < 25) { raw += 0.75; flags.push(`${proseWords} prose words`) }
  if (reasonTrap !== null) { raw += 2; flags.push(`trap#${reasonTrap} gives a reason`) }
  else if (longerTrap !== null) { raw += 1; flags.push(`trap#${longerTrap} longer`) }

  const weight = DIFFICULTY_WEIGHT[input.difficulty ?? 3] ?? 1
  return {
    score: Math.round(raw * weight * 100) / 100,
    signals: { proseWords, numericShare: share, hasReason, reasonBeforeWorking: before, ruleOpener, reasonTrap, longerTrap },
    flags,
  }
}
