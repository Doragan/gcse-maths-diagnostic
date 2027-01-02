// ─────────────────────────────────────────────────────────────────────────────
// The fraction a question hands over to be simplified.
//
// "Almost — that's the right value" is fair when the student had to FIND the
// fraction: 40/200 for "40p as a fraction of £2" has most of the work in it. On
// "Write 48/84 in its simplest form" it is not. Simplifying is the whole
// question there, and typing 48/84 straight back was told "Almost" too (user,
// 2027-01-02). So the renderer looks for the fraction in the question, and the
// grader says how far from it the student got.
//
// Read from the question rather than declared on the row, so a new simplifying
// question gets it without anyone remembering to ask for it.
// ─────────────────────────────────────────────────────────────────────────────

type Parts = { n: number; d: number }

/** A plain fraction or whole number as an answer writes it: "4/7", "3". Not a mixed number. */
function asFraction(s: string): Parts | null {
  const m = s.trim().match(/^(\d{1,9})(?:\s*\/\s*(\d{1,9}))?$/)
  if (!m) return null
  const d = m[2] === undefined ? 1 : Number(m[2])
  return d === 0 ? null : { n: Number(m[1]), d }
}

function hcf(a: number, b: number): number {
  while (b) [a, b] = [b, a % b]
  return a
}

/** Every fraction of whole numbers the question prints, stacked by frac() or typed as 48/84. */
function printedFractions(html: string): Parts[] {
  // frac()'s markup: the top in a span with the line under it, then the bottom.
  const flat = html
    .replace(/<span[^>]*border-bottom[^>]*>\s*(\d+)\s*<\/span>\s*<span[^>]*>\s*(\d+)\s*<\/span>/g, ' $1/$2 ')
    .replace(/<[^>]*>/g, ' ')
  // No lookbehind: an older iPhone cannot load a page with one in it.
  return [...flat.matchAll(/(^|[^\d./])(\d{1,9})\s*\/\s*(\d{1,9})(?!\d|\.\d|\s*\/)/g)]
    .map(m => ({ n: Number(m[2]), d: Number(m[3]) }))
}

/**
 * The fraction this question gives the student to simplify, as "48/84", or null
 * when it gives none: it prints a fraction equal to the answer that is not in
 * its simplest form.
 *
 * Null for a mixed-number answer. There the printed 14/6 is to be converted,
 * and "divide the top and the bottom" is not the advice.
 */
export function givenFraction(questionHtml: string, answer: string): string | null {
  const want = asFraction(answer)
  if (!want || want.n === 0) return null
  const given = printedFractions(questionHtml)
    .find(f => f.n * want.d === want.n * f.d && hcf(f.n, f.d) > 1)
  return given ? `${given.n}/${given.d}` : null
}

/** What an equal, unsimplified answer says about a question that gave `given`. */
export type SimplifyingProgress = {
  /** The student has made the numbers smaller, just not small enough. */
  started: boolean
  message: string
}

/**
 * How far an equal but unsimplified fraction has got from the one the question
 * gave. Null when the answer is not a plain fraction, which leaves the caller's
 * own message standing.
 *
 * Neither message names a number to divide by: that is the step being asked for.
 */
export function simplifyingProgress(typed: string, given: string): SimplifyingProgress | null {
  const t = typed.includes('/') ? asFraction(typed) : null
  const g = asFraction(given)
  if (!t || !g) return null
  const written = `${t.n}/${t.d}`
  if (t.d < g.d) {
    return {
      started: true,
      message: `Not there yet. ${written} is the right size, but a number bigger than 1 still goes into both ${t.n} and ${t.d}.`,
    }
  }
  return {
    started: false,
    message: t.d === g.d
      ? `Not quite. ${written} is the fraction you were given. Divide the top and the bottom by a number that goes into both.`
      : `Not quite. ${written} is the right size, but its numbers are bigger than in ${given}, the fraction you were given. `
        + 'To simplify, divide the top and the bottom by a number that goes into both.',
  }
}
