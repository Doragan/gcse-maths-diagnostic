// ─────────────────────────────────────────────────────────────────────────────
// How precisely a question asks to be answered, read from its own wording.
//
// A tolerance is only meaningful next to the rounding the question demands: 0.5
// is generous slack on "to the nearest whole number" and nonsense on "to 2
// decimal places". Parsing the demand is what lets scripts/audit-bank.ts tell
// those apart instead of guessing at an absolute threshold.
// ─────────────────────────────────────────────────────────────────────────────

export type RoundingDemand = {
  /** Size of one unit in the last place the student is asked to give. */
  unit: (answer: number) => number
  /** How to name it in a report ("2 d.p.", "nearest penny"). */
  phrase: string
}
/**
 * The rounding a question DEMANDS of the student, parsed from its own wording,
 * as the size of one unit in the last place the student is asked to give.
 *
 * Only instructions attached to the ANSWER count. A bounds question says both
 * "measured to the nearest kilometre" (about the DATA) and "give your answer to
 * 1 decimal place" (about the answer); reading the first as the second would
 * pass a 0.5 tolerance on a question that actually wants 0.1. So the match has
 * to sit in the window an answer word opens.
 *
 * Returns null when there is no instruction, or when resolving one would need
 * to know what unit the answer is in ("to the nearest cm" — cm of what?).
 * Silence is right there: a guess would either miss real problems or manufacture
 * false ones, and this check is only worth having if its hits are real.
 */
export function demandedRounding(text: string): RoundingDemand | null {
  const plain = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
  // An instruction runs from the answer word to the end of that sentence.
  // Anything before the answer word is describing the data instead.
  //
  // The sentence end cannot simply be the next full stop, because the two most
  // compact ways of writing the instruction contain full stops themselves —
  // "to 3 d.p.", "to 3 s.f." — and cutting at the first one leaves "answer to
  // 3 d", which matches nothing. So a break is a terminator that actually
  // starts a new sentence, and the window is capped so a stem with no
  // terminator at all cannot swallow the rest of the question.
  const WINDOW_CHARS = 160
  const windows = [...plain.matchAll(/answers?\b/gi)].map(m => {
    const rest = plain.slice(m.index!, m.index! + WINDOW_CHARS)
    const brk = rest.search(/[.?!]\s+[A-Z(]|[?!]/)
    return brk === -1 ? rest : rest.slice(0, brk)
  })

  for (const w of windows) {
    let m: RegExpMatchArray | null

    if ((m = w.match(/(\d+)\s*(?:decimal places?|d\.?\s?p\.?)\b/i))) {
      const n = Number(m[1])
      return { unit: () => 10 ** -n, phrase: `${n} d.p.` }
    }
    if ((m = w.match(/(\d+)\s*(?:significant figures?|sig(?:nificant)? figs?|s\.?\s?f\.?)\b/i))) {
      const n = Number(m[1])
      // The last place of an s.f. answer moves with its magnitude: 3 s.f. is a
      // 0.01 place at 1.23 and a 100 place at 12300, so it resolves per draw.
      return {
        unit: (ans: number) => {
          if (!Number.isFinite(ans) || ans === 0) return 10 ** -(n - 1)
          return 10 ** (Math.floor(Math.log10(Math.abs(ans))) - n + 1)
        },
        phrase: `${n} s.f.`,
      }
    }
    // Fixed-size "nearest" units. Deliberately no bare measurement words
    // (cm, m, kg): the answer's own unit is not knowable from here.
    const NEAREST: [RegExp, number, string][] = [
      [/nearest\s+(?:whole number|whole|integer)\b/i, 1, 'nearest whole number'],
      [/nearest\s+(?:penny|pence|1p)\b/i, 0.01, 'nearest penny'],
      [/nearest\s+(?:pound|£\s?1)\b/i, 1, 'nearest pound'],
      [/nearest\s+degree\b/i, 1, 'nearest degree'],
      [/nearest\s+ten\b/i, 10, 'nearest ten'],
      [/nearest\s+hundred\b/i, 100, 'nearest hundred'],
      [/nearest\s+thousand\b/i, 1000, 'nearest thousand'],
    ]
    for (const [re, unit, phrase] of NEAREST) if (re.test(w)) return { unit: () => unit, phrase }
    // "nearest £100", "nearest 0.1", "nearest 5"
    if ((m = w.match(/nearest\s+£?\s?(\d+(?:\.\d+)?)\b/i))) {
      const unit = Number(m[1])
      if (unit > 0) return { unit: () => unit, phrase: `nearest ${m[1]}` }
    }
  }
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// Is the expected answer a rounding, and is the rounding what is being tested?
//
// The grader accepts a value that ROUNDS TO the expected answer — "13.94166667"
// for "13.94" — with a nudge to round. That leniency rests on two assumptions,
// and each is false on part of the bank:
//
//   1. The expected answer IS a rounding. On an exact one (a probability of
//      0.3, a bound of 39.5, a median of 8.5) nothing was rounded, so 0.28 or
//      39.54 is not "unrounded" — it is wrong. Measured 2026-12-19: about 19 of
//      the 45 published answer slots the nudge fired on were exact, and on
//      7168c1d6 it marked 0.28 correct for 0.3 over the author's own trap.
//   2. Rounding is not the skill. On a rounding question the nudge credits the
//      one thing the question asks the student to do.
// ─────────────────────────────────────────────────────────────────────────────

/** What the grader needs to know about rounding, beyond the two answers. */
export type RoundingContext = {
  /**
   * Rounding is the skill under test, so an unrounded answer is wrong rather
   * than a nudge.
   */
  assessed: boolean
  /**
   * The expected answer is a rounding of a longer value on this draw. When it
   * is not, "rounds to the answer" is just "near the answer", and neither the
   * round-it nudge nor the "one out in the last place" message applies.
   */
  rounded: boolean
}

/**
 * Skills where an unrounded answer misses the point of the question. Estimating
 * is here because "work it out exactly, then round the result" is THE classic
 * wrong method for it. Bounds is not: its answers are exact (39.5 is not a
 * rounding of anything), which the `rounded` test already handles.
 */
export const ROUNDING_SKILLS: readonly string[] = ['rounding', 'significant_figures', 'estimating']

/**
 * Whether a rendered answer is a ROUNDING, from what the renderer knows.
 *
 * Two signals, because each is blind somewhere:
 *   - the template, re-evaluated with round() as a no-op (`unroundedValue`). If
 *     that differs from the rendered value, round() changed something on this
 *     draw. A round() that changes nothing is tidying float noise
 *     (round(0.1 + 0.2, 2)), and on that draw the answer is exact.
 *   - the wording ("to 2 decimal places", "nearest penny") or a currency sign,
 *     which catches rounding the template does not do through round(): a
 *     toFixed(), or a value chosen from a list of literals.
 *
 * The template wins when it can see everything: one that rounds only through
 * round() and left this draw's value alone is exact, whatever the wording says,
 * because the question's numbers came out exact this time. Wording only decides
 * when the template might be rounding out of sight.
 */
export function answerIsRounded(opts: {
  answerTemplate: string
  renderedAnswer: string
  /** The answer template evaluated with round() as the identity, or NaN when that failed. */
  unroundedValue: number
  /** The wording around the answer: the question text, part prompt, blank prompt. */
  text: string
}): boolean {
  const { answerTemplate, renderedAnswer, unroundedValue, text } = opts
  const rendered = firstNumber(renderedAnswer)
  if (Number.isFinite(rendered) && Number.isFinite(unroundedValue)
    && Math.abs(unroundedValue - rendered) > 1e-9 * Math.max(1, Math.abs(rendered))) {
    return true
  }
  // floor/ceil/trunc can round too ("to the nearest whole number below"), and
  // the no-op re-evaluation leaves them alone, so a template using one is not
  // fully seen.
  const templateSeesAll = /\bround\s*\(/.test(answerTemplate)
    && !/\.to(?:Fixed|Precision)\s*\(|Math\.(?:floor|ceil|trunc)\s*\(/.test(answerTemplate)
    && Number.isFinite(unroundedValue)
  if (templateSeesAll) return false
  return demandedRounding(text) !== null || /[£$€]/.test(renderedAnswer)
}

/**
 * The context checkAnswer takes, from the question's skills and the renderer's
 * verdict on the answer. `answerRounded` undefined — a surface that did not
 * render through the engine — assumes a rounding, which is the old behaviour
 * for the nudge; the skill rule applies either way.
 */
export function roundingContext(
  skillIds: readonly string[] | null | undefined,
  answerRounded: boolean | undefined,
): RoundingContext {
  return {
    assessed: (skillIds ?? []).some(id => ROUNDING_SKILLS.includes(id)),
    rounded: answerRounded ?? true,
  }
}

/**
 * Values that round to `answer` without being it — the answer ± 0.4 of its last
 * place — for the harness and the bank audit to feed the grader on a rounding
 * question, where none of them may be marked correct.
 *
 * The last place comes from the wording when it names one ("to 2 s.f." on 3500
 * is a place of 100, which the digits alone cannot say), and from the answer's
 * own decimal places otherwise. Empty for an answer with no number in it.
 */
export function unroundedProbes(answer: string, text: string): string[] {
  const value = firstNumber(answer)
  if (!Number.isFinite(value)) return []
  const dm = answer.replace(/^(-?)\./, '$10.').match(/-?\d+(?:\.(\d+))?/)
  const dp = dm && dm[1] ? dm[1].length : 0
  const demand = demandedRounding(text)
  const unit = demand ? demand.unit(value) : 10 ** -dp
  const places = Math.max(0, -Math.floor(Math.log10(unit))) + 2
  return [value + 0.4 * unit, value - 0.4 * unit].map(v => String(+v.toFixed(places)))
}

function firstNumber(s: string): number {
  const m = s.replace(/,(?=\d{3}\b)/g, '').replace(/(^|[^\d])\.(\d)/g, '$10.$2').match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/i)
  return m ? parseFloat(m[0]) : NaN
}
