// ── Algebraic equivalence for the 'expression' answer type ──────────────────
//
// The expression grader was a set of string sorts (answerChecker's sortedTerms /
// sortedFactors / fractionPartsMatch). They caught reordering — "6+3n" for
// "3n+6" — and nothing else. Measured against the live grader on 2026-12-13,
// every one of these was REJECTED against a stored answer of 3(n+2):
//
//   3n+6     6+3n     (n+2)×3     3(2+n)
//
// all of which a mark scheme credits "oe". The function machines lesson had to
// make its typed check multiple choice because of it, and the rest of the
// algebra spine (substitution → forming expressions → linear equations) needs
// typed expression checks to work at all.
//
// ── HOW EQUALITY IS DECIDED ─────────────────────────────────────────────────
// Each side is parsed — by hand, into a small AST, never `eval` — and then
// evaluated SYMBOLICALLY into a ratio of polynomials with exact rational
// coefficients (BigInt numerators and denominators: no float anywhere). Two
// answers are equal when p/q and r/s cross-multiply to the same polynomial,
// ps = qr. That is an identity on polynomials, not a sample at a few points, so
// it cannot be fooled by an unlucky choice of point and needs no tolerance.
//
// ── WHY EQUAL IS NOT ENOUGH: THE FORM ───────────────────────────────────────
// "Expand 3(n+2)", "factorise 3n+6" and "simplify c+c+c+c" all have an answer
// that is EQUAL to the question. Accept every equal form and a student scores
// by typing the question back. So an equal answer is accepted only when its
// FORM is acceptable too, and there are exactly two acceptable forms:
//
//  1. The SAME FORM as the stored answer (formSignature): the same structure
//     of sums, products and brackets, with the order of terms and factors free
//     and the coefficients free (value equality has already pinned them down).
//     "(n+2)×3" and "3(2+n)" have the form of "3(n+2)"; "3n+6" does not.
//  2. A FULLY EXPANDED AND COLLECTED polynomial (isCollected): every term a
//     single coefficient times distinct letters, no two terms alike. That is
//     what "3n+6" is, and it is a simplest form in its own right.
//
// Form 2 is refused when the question assesses its form, which is what makes
// "factorise" safe — the expanded form there is the question. The caller
// decides that (see answerChecker: `requires_simplest`, or an authored trap that
// is equal to the answer, which is the author saying in data that this form is
// wrong).
//
// What that rule does with the bank as it stands (2026-12-13, 36 expression
// answers): a "simplify" question with requires_simplest OFF is still safe,
// because the question's own expression — "c+c+c+c", "4m × 5m" — is neither
// the answer's form nor collected. An "expand" question is safe for the same
// reason: the bracketed form is neither. Only a "factorise" question depends on
// the flag, and both in the bank have it set.
//
// ── WHAT FAILS CLOSED ───────────────────────────────────────────────────────
// Anything outside the grammar returns null, and the caller falls back to the
// string comparisons exactly as before — so this can only ever ACCEPT more, and
// only what it can prove:
//  • √, ∛, '=', ',', '_' (a mixed number), '%', any character it does not know;
//  • a letter directly followed by a digit ("n3" — n×3 or n³?);
//  • an implicit product straight after '/' ("1/2n" — (1/2)n or 1/(2n)?);
//  • a run of three or more letters, which is a word ("and", "cm³" is fine —
//    two letters — and simply fails to be equal);
//  • negative, fractional or large indices;
//  • an answer with no letter in it at all: a number is not algebra, and the
//    other answer types own numbers ("60" must not be accepted for "2²×3×5").
// ─────────────────────────────────────────────────────────────────────────────

// ── Exact rationals ──────────────────────────────────────────────────────────

type Rat = { n: bigint; d: bigint }   // lowest terms, d > 0

const ZERO = BigInt(0)
const ONE = BigInt(1)

function bigAbs(a: bigint): bigint { return a < ZERO ? -a : a }
function bigGcd(a: bigint, b: bigint): bigint {
  a = bigAbs(a); b = bigAbs(b)
  while (b !== ZERO) { const t = a % b; a = b; b = t }
  return a
}
function rat(n: bigint, d: bigint): Rat {
  if (d < ZERO) { n = -n; d = -d }
  const g = bigGcd(n, d)
  return g > ONE ? { n: n / g, d: d / g } : { n, d }
}
const ratAdd = (a: Rat, b: Rat) => rat(a.n * b.d + b.n * a.d, a.d * b.d)
const ratMul = (a: Rat, b: Rat) => rat(a.n * b.n, a.d * b.d)

/** "0.25" → 1/4, "12" → 12. The literal is already known to match NUMBER. */
function parseRat(lit: string): Rat {
  const [whole, frac = ''] = lit.split('.')
  return rat(BigInt(whole + frac), BigInt('1' + '0'.repeat(frac.length)))
}

// ── Polynomials with rational coefficients ───────────────────────────────────
//
// A monomial is keyed by its letters and powers in a fixed order — "n^2.p^1" —
// with '' for the constant term. A polynomial is a map from key to a non-zero
// coefficient, so two equal polynomials are two equal maps.

type Poly = Map<string, Rat>

/** A guard on blow-up: (x+1)^12 has 13 terms, nothing a student types has 200. */
const MAX_TERMS = 200
const MAX_INDEX = 12

function monoParse(key: string): Map<string, number> {
  const m = new Map<string, number>()
  if (key) for (const part of key.split('.')) {
    const [name, e] = part.split('^')
    m.set(name, Number(e))
  }
  return m
}
function monoKey(m: Map<string, number>): string {
  return [...m.entries()].filter(([, e]) => e !== 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, e]) => `${name}^${e}`).join('.')
}
function monoMul(a: string, b: string): string {
  if (!a) return b
  if (!b) return a
  const m = monoParse(a)
  for (const [name, e] of monoParse(b)) m.set(name, (m.get(name) ?? 0) + e)
  return monoKey(m)
}

function polyConst(r: Rat): Poly {
  return r.n === ZERO ? new Map() : new Map([['', r]])
}
function polyAdd(a: Poly, b: Poly, sign: 1 | -1 = 1): Poly {
  const out = new Map(a)
  for (const [k, c] of b) {
    const term = sign === 1 ? c : { n: -c.n, d: c.d }
    const sum = out.has(k) ? ratAdd(out.get(k)!, term) : term
    if (sum.n === ZERO) out.delete(k); else out.set(k, sum)
  }
  return out
}
function polyMul(a: Poly, b: Poly): Poly | null {
  let out: Poly = new Map()
  for (const [ka, ca] of a) for (const [kb, cb] of b) {
    out = polyAdd(out, new Map([[monoMul(ka, kb), ratMul(ca, cb)]]))
  }
  return out.size > MAX_TERMS ? null : out
}
function polyEqual(a: Poly, b: Poly): boolean {
  if (a.size !== b.size) return false
  for (const [k, c] of a) {
    const o = b.get(k)
    if (!o || o.n !== c.n || o.d !== c.d) return false
  }
  return true
}

/** A ratio of polynomials. `den` is never the zero polynomial. */
type RatFn = { num: Poly; den: Poly }

const fnMul = (a: RatFn, b: RatFn): RatFn | null => {
  const num = polyMul(a.num, b.num), den = polyMul(a.den, b.den)
  return num && den ? { num, den } : null
}
const fnDiv = (a: RatFn, b: RatFn): RatFn | null => {
  if (b.num.size === 0) return null   // division by zero: no value, no verdict
  return fnMul(a, { num: b.den, den: b.num })
}
const fnAdd = (a: RatFn, b: RatFn, sign: 1 | -1): RatFn | null => {
  const l = polyMul(a.num, b.den), r = polyMul(b.num, a.den), den = polyMul(a.den, b.den)
  return l && r && den ? { num: polyAdd(l, r, sign), den } : null
}

// ── The AST ──────────────────────────────────────────────────────────────────
//
// Brackets are KEPT as nodes. The value ignores them; the form signature is
// built from them, and is the reason this is an AST rather than a direct
// evaluation.

type Node =
  | { k: 'num'; lit: string }
  | { k: 'sym'; name: string }
  | { k: 'paren'; x: Node }
  | { k: 'pow'; base: Node; e: number }
  /** A product with any division chain: (num[0]·num[1]·…) / (den[0]·den[1]·…). */
  | { k: 'mul'; num: Node[]; den: Node[] }
  /** A sum. A single negated term ("-3n") is a sum of one. */
  | { k: 'add'; terms: { neg: boolean; x: Node }[] }

const NUMBER = /^\d+(?:\.\d+)?/
/** π is an indeterminate here like any letter — it is transcendental, so that is exact. */
const SYMBOL = /^[a-zπ]/
/** Characters the grammar can read at all. Anything else: not ours, fail closed. */
const ALPHABET = /^[0-9a-zπ.+\-*/÷·⋅^()]+$/

function parse(src: string): Node | null {
  const s = src.replace(/[÷]/g, '/').replace(/[·⋅]/g, '*')
  if (!s || !ALPHABET.test(s)) return null
  if (/[a-z]{3,}/.test(s)) return null          // a word, not a product of letters
  let i = 0

  function expr(): Node | null {
    const terms: { neg: boolean; x: Node }[] = []
    let neg = false
    if (s[i] === '+' || s[i] === '-') { neg = s[i] === '-'; i++ }
    for (;;) {
      const t = term()
      if (!t) return null
      terms.push({ neg, x: t })
      if (s[i] !== '+' && s[i] !== '-') break
      neg = s[i] === '-'
      i++
    }
    return terms.length === 1 && !terms[0].neg ? terms[0].x : { k: 'add', terms }
  }

  /** True when the next character begins a factor with no operator before it. */
  function implicitNext(): boolean {
    return i < s.length && (SYMBOL.test(s[i]) || s[i] === '(' || /[\d.]/.test(s[i]))
  }

  function term(): Node | null {
    const first = power()
    if (!first) return null
    const num: Node[] = [first], den: Node[] = []
    for (;;) {
      let into = num
      if (s[i] === '*' || s[i] === '/') {
        into = s[i] === '/' ? den : num
        i++
      } else if (implicitNext()) {
        // A digit straight after a letter: "n3" is n×3 to one reader and n³ to
        // another. After ')' it is unambiguous — "(n+2)3" — and allowed.
        if (/[\d.]/.test(s[i]) && s[i - 1] !== ')') return null
      } else break
      const f = power()
      if (!f) return null
      into.push(f)
      // After '/', an implicit product is ambiguous: "1/2n" is (1/2)n by the
      // left-to-right rule and 1/(2n) to most people who type it. Refuse.
      if (into === den && implicitNext()) return null
    }
    return num.length === 1 && den.length === 0 ? first : { k: 'mul', num, den }
  }

  function power(): Node | null {
    const base = atom()
    if (!base) return null
    if (s[i] !== '^') return base
    i++
    const wrapped = s[i] === '('
    if (wrapped) i++
    const m = s.slice(i).match(/^\d+/)
    if (!m) return null                          // negative or symbolic index
    i += m[0].length
    if (wrapped) { if (s[i] !== ')') return null; i++ }
    const e = Number(m[0])
    if (e > MAX_INDEX) return null
    if (s[i] === '^') return null                // a tower: not GCSE, not ours
    return { k: 'pow', base, e }
  }

  function atom(): Node | null {
    const c = s[i]
    if (c === '(') {
      i++
      const x = expr()
      if (!x || s[i] !== ')') return null
      i++
      return { k: 'paren', x }
    }
    const m = s.slice(i).match(NUMBER)
    if (m) { i += m[0].length; return { k: 'num', lit: m[0] } }
    if (c !== undefined && SYMBOL.test(c)) { i++; return { k: 'sym', name: c } }
    return null
  }

  const root = expr()
  return root && i === s.length ? root : null
}

// ── Value ────────────────────────────────────────────────────────────────────

function value(n: Node): RatFn | null {
  const unit: Poly = polyConst({ n: ONE, d: ONE })
  switch (n.k) {
    case 'num': return { num: polyConst(parseRat(n.lit)), den: unit }
    case 'sym': return { num: new Map([[`${n.name}^1`, { n: ONE, d: ONE }]]), den: unit }
    case 'paren': return value(n.x)
    case 'pow': {
      const b = value(n.base)
      if (!b) return null
      let acc: RatFn | null = { num: unit, den: unit }
      for (let j = 0; j < n.e && acc; j++) acc = fnMul(acc, b)
      return acc
    }
    case 'mul': {
      let acc: RatFn | null = { num: unit, den: unit }
      for (const f of n.num) { const v = value(f); acc = v && acc ? fnMul(acc, v) : null }
      for (const f of n.den) { const v = value(f); acc = v && acc ? fnDiv(acc, v) : null }
      return acc
    }
    case 'add': {
      let acc: RatFn | null = { num: new Map(), den: unit }
      for (const t of n.terms) { const v = value(t.x); acc = v && acc ? fnAdd(acc, v, t.neg ? -1 : 1) : null }
      return acc
    }
  }
}

function hasSymbol(n: Node): boolean {
  switch (n.k) {
    case 'num': return false
    case 'sym': return true
    case 'paren': return hasSymbol(n.x)
    case 'pow': return hasSymbol(n.base)
    case 'mul': return [...n.num, ...n.den].some(hasSymbol)
    case 'add': return n.terms.some(t => hasSymbol(t.x))
  }
}

// ── Form ─────────────────────────────────────────────────────────────────────

/** Strip brackets that change nothing: around a single factor, or a whole sum. */
function unwrap(n: Node): Node {
  while (n.k === 'paren') n = n.x
  return n
}

/**
 * The additive terms, signs dropped (value equality pins them). A bracketed
 * sum ADDED to something is flattened — "5+(n+2)" is just untidy — but one
 * that is SUBTRACTED is not: "-(n+2)" is the unexpanded form of "-n-2".
 */
function sumTerms(n: Node): Node[] {
  const u = unwrap(n)
  if (u.k !== 'add') return [u]
  return u.terms.flatMap(t => {
    const inner = unwrap(t.x)
    if (inner.k === 'add' && t.neg) return [t.x]
    return sumTerms(t.x)
  })
}

/** Factors of a term, numerator and denominator, through redundant brackets. */
function factorsOf(n: Node): { num: Node[]; den: Node[] } {
  const out = { num: [] as Node[], den: [] as Node[] }
  const walk = (x: Node, inDen: boolean) => {
    const u = unwrap(x)
    if (u.k === 'mul') {
      u.num.forEach(f => walk(f, inDen))
      u.den.forEach(f => walk(f, !inDen))
    } else if (u.k === 'add' && u.terms.length === 1) {
      walk(u.terms[0].x, inDen)                   // "3(-n)": the sign is value, not form
    } else {
      (inDen ? out.den : out.num).push(x)
    }
  }
  walk(n, false)
  return out
}

/**
 * The common factor still inside a polynomial: the largest number and the
 * highest power of each letter that divide every term, signs ignored. With
 * rational coefficients the number is gcd(numerators) / lcm(denominators),
 * which is what is left to take out once each coefficient is in lowest terms.
 *   6x + 10 → 2      2x + 5 → 1      4x²y + 7xy → xy      x/2 + 1/4 → 1/4
 */
function polyContent(p: Poly): { r: Rat; letters: Map<string, number> } {
  let g = ZERO, l = ONE
  let letters: Map<string, number> | null = null
  for (const [key, c] of p) {
    g = bigGcd(g, c.n)
    l = (l * c.d) / bigGcd(l, c.d)
    const m = monoParse(key)
    if (!letters) { letters = m; continue }
    for (const [name, e] of letters) letters.set(name, Math.min(e, m.get(name) ?? 0))
  }
  return { r: rat(g, l), letters: letters ?? new Map() }
}

/**
 * The common factor left inside a bracketed sum, as a key: "2" for (6x+10),
 * "1" for (2x+5) and for (-2x-5). See formSignature's `content`.
 */
function bracketContent(n: Node): string {
  const v = value(n)
  if (!v) return '?'
  const top = polyContent(v.num), bottom = polyContent(v.den)
  const r = bottom.r.n === ZERO ? top.r : rat(top.r.n * bottom.r.d, top.r.d * bottom.r.n)
  const letters = new Map(top.letters)
  for (const [name, e] of bottom.letters) letters.set(name, (letters.get(name) ?? 0) - e)
  const key = monoKey(letters)
  return `${bigAbs(r.n)}/${r.d}${key ? ':' + key : ''}`
}

function factorSig(f: Node, content: boolean): string {
  const u = unwrap(f)
  // A bracketed sum, with — when the form is being marked — the factor still
  // inside it. That is what tells 4(3x+5) from 2(6x+10): the same shape, but
  // only one of them is FULLY factorised.
  const bracket = (b: Node) => `[${formSignature(b, content)}]` + (content ? `{${bracketContent(b)}}` : '')
  switch (u.k) {
    case 'num': return '#'
    case 'sym': return u.name
    case 'pow': {
      const b = unwrap(u.base)
      return b.k === 'sym' ? `${b.name}^${u.e}`
        : b.k === 'num' ? '#'
        : b.k === 'add' ? `${bracket(b)}^${u.e}`
        : `[${formSignature(b, content)}]^${u.e}`
    }
    case 'add': return bracket(u)
    default: return `[${formSignature(u, content)}]`
  }
}

function sideSig(fs: Node[], content: boolean): string {
  const sigs = fs.map(f => factorSig(f, content))
  // ONE number in a product is a coefficient; two is an unfinished
  // multiplication ("2×3n" for "6n"), which is a different form.
  const numbers = sigs.filter(x => x === '#').length
  return [numbers > 1 ? '##' : '', ...sigs.filter(x => x !== '#').sort()].join(',')
}

function termSig(t: Node, content: boolean): string {
  const { num, den } = factorsOf(t)
  return `P(${sideSig(num, content)}/${sideSig(den, content)})`
}

/**
 * The shape of an expression, with term order, factor order and the values
 * of coefficients all forgotten. Two EQUAL expressions with the same signature
 * are the same answer written in the same form.
 *
 *   3(n+2), (n+2)×3, 3(2+n)   one product: a number times a bracketed sum
 *                             of (a number) and (n)
 *   3n+6, 6+3n                a sum of (a number) and (n)
 *   c+c+c+c                   a sum of four (c)s — not the form of 4c
 *
 * `content` — set when the question marks its form — also records, for every
 * bracketed sum, the common factor still inside it (bracketContent). Without
 * it, 2(6x+10) has the form of 4(3x+5) and x(6x+15) the form of 3x(2x+5),
 * and "factorise fully" accepted both; a mark scheme gives an incomplete
 * factorisation B1 of B2, not the marks. Signs, order and decimal or
 * fraction coefficients stay free all the same — the key is the size of the
 * common factor, not how it is written — which is why -3x(-2x-5) and
 * 3x(5+2x) still count for 3x(2x+5). Off, it is the signature it always was,
 * so an unmarked form ("write an expression for…") still takes 2(6x+10).
 */
function formSignature(n: Node, content = false): string {
  const terms = sumTerms(n)
  if (terms.length === 1) return termSig(terms[0], content)
  return `S(${terms.map(t => termSig(t, content)).sort().join(';')})`
}

/**
 * Fully expanded and collected: every term is at most one number times
 * distinct letters (each to a whole-number power), divided by at most one
 * number, and no two terms have the same letters. "3n+6", "n/2+1", "4c",
 * "20m^2" are; "c+c+c+c", "4m×5m", "3(n+2)", "n·n", "6/(n+2)" are not.
 */
function isCollected(n: Node): boolean {
  const seen = new Set<string>()
  for (const t of sumTerms(n)) {
    const { num, den } = factorsOf(t)
    let numbers = 0
    const letters = new Map<string, number>()
    for (const f of num) {
      const u = unwrap(f)
      if (u.k === 'num') { numbers++; continue }
      const base = u.k === 'pow' ? unwrap(u.base) : u
      if (base.k !== 'sym' || letters.has(base.name)) return false
      letters.set(base.name, u.k === 'pow' ? u.e : 1)
    }
    if (numbers > 1) return false
    if (den.length > 1 || den.some(f => unwrap(f).k !== 'num')) return false
    const key = monoKey(letters)
    if (seen.has(key)) return false
    seen.add(key)
  }
  return true
}

// ── The two questions answerChecker asks ─────────────────────────────────────

type Parsed = { ast: Node; v: RatFn }

function read(s: string): Parsed | null {
  const ast = parse(s)
  if (!ast || !hasSymbol(ast)) return null
  const v = value(ast)
  if (!v || v.den.size === 0) return null
  return { ast, v }
}

function equalValue(a: Parsed, b: Parsed): boolean {
  const l = polyMul(a.v.num, b.v.den), r = polyMul(b.v.num, a.v.den)
  return !!l && !!r && polyEqual(l, r)
}

/**
 * Are two NORMALISED answers the same algebraic expression? Form ignored —
 * this is for deciding whether a TRAP is equal to the answer, which is the
 * author telling us the form is being assessed. Null when either side is
 * outside the grammar.
 */
export function sameAlgebraicValue(a: string, b: string): boolean | null {
  const pa = read(a), pb = read(b)
  return pa && pb ? equalValue(pa, pb) : null
}

/**
 * Should `student` be accepted for `canonical` (both NORMALISED)? Equal value,
 * AND either the canonical's own form or — unless `formAssessed` — a fully
 * expanded and collected form. Null when either side is outside the grammar,
 * so the caller can fall back to its string comparisons.
 */
export function algebraicMatch(student: string, canonical: string, formAssessed: boolean): boolean | null {
  const ps = read(student), pc = read(canonical)
  if (!ps || !pc) return null
  if (!equalValue(ps, pc)) return false
  if (formSignature(ps.ast, formAssessed) === formSignature(pc.ast, formAssessed)) return true
  return !formAssessed && isCollected(ps.ast)
}
