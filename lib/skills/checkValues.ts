// ─────────────────────────────────────────────────────────────────────────────
// Keeping a section's check off the numbers the section just worked.
//
// A check is a bank question drawn on fresh random values, under a section
// whose own question was worked through on screen moments before. Now and then
// the draw lands on the SAME numbers — "3 : 5, Ben gets £25" at the top of the
// section and again in the check — and the check stops being a check: the
// answer is in the working above it (reported 2026-11-27).
//
// So a draw is refused when every number in it already appears in the
// section's question. Every, not any: a check that shares one number with the
// section is still a fresh question, and refusing those would refuse most of a
// small parameter space.
// ─────────────────────────────────────────────────────────────────────────────

/** The numbers written in some text or HTML, in order: "£4.20 for 1,500 g" → [4.2, 1500]. */
export function numbersIn(text: string): number[] {
  const plain = text
    .replace(/<[^>]*>/g, ' ')
    // An entity is one character, not a number: 18 published rows write their
    // minus as &#8722;, which was read as 8722, so a check on 10⁻² never
    // matched the 10⁻² just worked (review, 2026-12-24). Numbered ones become
    // their character (&#178; is ², read below); named ones a space.
    .replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(Number(c)))
    .replace(/&#x([0-9a-f]+);/gi, (_, c) => String.fromCodePoint(parseInt(c, 16)))
    .replace(/&[a-z]+\d*;/gi, ' ')
    // A power is a number too: "5² = 25" shows a 2. Read as a separate number,
    // never joined to its base — 5² is 5 and 2, not 52. Without this a check
    // asking for 5⁻² sat under a section that had just worked 5² (2026-12-03).
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, sup => ` ${[...sup].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')} `)
    // So is a root's small number: ∛27 shows a 3, as the bank's own <mroot> writes it (2026-12-21).
    .replace(/∛/g, ' 3 ')
    .replace(/∜/g, ' 4 ')
    // A thousands comma joins one number, not two.
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
  return (plain.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)
}

/**
 * True when every number in `question` is one `shown` has already shown — so
 * the question is, in effect, the one just worked. A question with no numbers
 * repeats nothing.
 */
export function repeatsNumbers(question: string, shown: string): boolean {
  const asked = numbersIn(question)
  if (asked.length === 0) return false
  const seen = new Set(numbersIn(shown))
  return asked.every(n => seen.has(n))
}

/** True when an answer has a negative number in it, in front of n or on the end: "−4n + 9", "6n − 5". */
export const hasNegative = (answer: string): boolean => /[-−]/.test(answer)

/**
 * How many times to redraw before settling for a repeat. Generous: the worst
 * space a check has is a handful of scenarios, and a repeat that survives this
 * many draws is one the question cannot avoid.
 */
export const REDRAWS = 40

/**
 * Draw until the question repeats none of `avoid` — each a text whose numbers
 * it must not simply repeat: the section's own working, and on "Try another"
 * the question just shown, which a small space of draws otherwise hands back
 * one time in four (indices, review 2026-12-21) — or until REDRAWS runs out.
 *
 * `avoid` is in order of how much each matters. When no draw keeps clear of
 * them all, the one kept is the draw that keeps clear of the earliest: a check
 * under the indices table of cubes, 1³ to 5³, has every draw on screen
 * somewhere, and must still keep off the section's own question rather than
 * take whatever came last (review, 2026-12-24).
 *
 * `suits` says whether a draw is one the section wants at all, and comes before
 * every one of them: better a repeat than a question the section isn't on.
 */
export function drawFresh<T extends { question: string }>(
  draw: () => T, avoid: readonly (string | null | undefined)[], suits: (q: T) => boolean = () => true,
): T {
  const texts = avoid.filter((t): t is string => !!t)
  // Whether it suits, then which texts it repeats, as 0s and 1s in order: a smaller string is better.
  const score = (q: T) => (suits(q) ? '0' : '1') + texts.map(t => (repeatsNumbers(q.question, t) ? '1' : '0')).join('')
  let best = draw()
  let bestScore = score(best)
  for (let k = 0; k < REDRAWS && bestScore.includes('1'); k++) {
    const next = draw()
    const s = score(next)
    if (s < bestScore) { best = next; bestScore = s }
  }
  return best
}
