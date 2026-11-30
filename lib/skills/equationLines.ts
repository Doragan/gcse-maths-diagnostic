// ─────────────────────────────────────────────────────────────────────────────
// Reading a line of working as an equation, so a test can check the maths.
//
// The solving-equations investigation is written as lines of working, and
// every one is a claim: "4x = 28" is true at x = 7 or it is not. Reading each
// line back and putting the solution in is how the harness knows a worked
// example has no slip, that every wrong line offered really IS wrong, and that
// the slip in a spot-the-mistake solution is exactly where it is said to be —
// rather than trusting the author's arithmetic across every draw.
//
// A line is page prose: a real minus (−), × and ÷, and {a/b} for a stacked
// fraction. One letter, and "3x" means 3 × x. Nothing else is accepted, so a
// line this cannot read fails loudly instead of passing by accident.
// ─────────────────────────────────────────────────────────────────────────────

/** The value of one side of an equation at `x`. Throws on anything it cannot read. */
export function evaluateSide(text: string, letter: string, x: number): number {
  const src = text
    .replace(/\{([^{}/]+)\/([^{}/]+)\}/g, '(($1)/($2))')
    .replace(/[−–]/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '')
  let i = 0
  const peek = () => src[i]
  const fail = (why: string): never => { throw new Error(`cannot read "${text}": ${why} at ${i}`) }

  // expr := term (('+' | '-') term)*
  function expr(): number {
    let v = term()
    while (peek() === '+' || peek() === '-') {
      const op = src[i++]
      const t = term()
      v = op === '+' ? v + t : v - t
    }
    return v
  }
  // term := unary (('*' | '/') unary | implicit factor)*
  function term(): number {
    let v = unary()
    for (;;) {
      const c = peek()
      if (c === '*' || c === '/') {
        i++
        const u = unary()
        v = c === '*' ? v * u : v / u
      } else if (c === letter || c === '(') {
        v *= factor()          // 3x, 2(x + 1)
      } else {
        return v
      }
    }
  }
  function unary(): number {
    if (peek() === '-') { i++; return -unary() }
    if (peek() === '+') { i++; return unary() }
    return factor()
  }
  function factor(): number {
    const c = peek()
    if (c === '(') {
      i++
      const v = expr()
      if (peek() !== ')') fail('no closing bracket')
      i++
      return v
    }
    if (c === letter) { i++; return x }
    const m = /^\d+(\.\d+)?/.exec(src.slice(i))
    if (!m) return fail('expected a number')
    i += m[0].length
    return Number(m[0])
  }

  const v = expr()
  if (i !== src.length) fail('unexpected text')
  return v
}

/** Both sides of a line of working, at `x`. */
export function sidesAt(line: string, letter: string, x: number): [number, number] {
  const sides = line.split('=')
  if (sides.length !== 2) throw new Error(`"${line}" is not one equation`)
  return [evaluateSide(sides[0], letter, x), evaluateSide(sides[1], letter, x)]
}

/** Whether `x` makes the line true. */
export function holdsAt(line: string, letter: string, x: number): boolean {
  const [l, r] = sidesAt(line, letter, x)
  return Math.abs(l - r) < 1e-9
}

/**
 * The one value that makes a linear line true, found from two evaluations —
 * the line is straight in x, so (left − right) is too. Null when no value does
 * or every value does: neither is a line of working with an answer.
 */
export function solutionOf(line: string, letter: string): number | null {
  const diff = (x: number) => { const [l, r] = sidesAt(line, letter, x); return l - r }
  const d0 = diff(0)
  const slope = diff(1) - d0
  if (Math.abs(slope) < 1e-12) return null
  // Rounded past float noise: {x/3} + 4 = 9 otherwise solves to 15.000000000000014.
  return Math.round((-d0 / slope) * 1e9) / 1e9
}
