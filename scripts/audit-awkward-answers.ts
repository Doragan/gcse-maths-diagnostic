import './env'
import { createClient } from '@supabase/supabase-js'
import { renderMultiPartQuestion, renderQuestion, type RenderedTrap } from '../lib/questions/paramEngine'
import { checkAnswer, type CheckResult } from '../lib/questions/answerChecker'
import { roundingContext } from '../lib/questions/rounding'

// ─────────────────────────────────────────────────────────────────────────────
// Awkward answers against the live bank.
//
//   npx tsx scripts/audit-awkward-answers.ts            published questions
//   npx tsx scripts/audit-awkward-answers.ts --drafts   the whole table
//   npx tsx scripts/audit-awkward-answers.ts --all      list every example
//
// audit-bank.ts feeds each question its OWN answer, so it never sees a form a
// student would type. This takes each rendered answer and rewrites it: ways of
// typing the same thing (a ½ from a phone keyboard, "kilograms" for "kg",
// "3/4 kg", a full stop at the end), which must be marked right, and things
// that merely contain the right number ("12 or 13", "√12", "12x"), which must
// not be. It prints the verdicts that disagree, grouped by the rewrite.
//
// A hit is a question to ask, not proof of a fault: a few rewrites are
// judgement calls. Read-only.
// ─────────────────────────────────────────────────────────────────────────────

const DRAWS = 6
const DRAFTS = process.argv.includes('--drafts')
const ALL = process.argv.includes('--all')

type Unit = {
  id: string, answer: string, type: string, tol: number | null, traps: RenderedTrap[]
  simplest: boolean, template: string, subjects?: string[] | null, form?: any
  rounded: boolean, skills: string[]
}
/** `clean`: the answer names its unit properly, so it must not be flagged for one. */
type Probe = { tag: string, typed: string, want: 'right' | 'wrong' | 'wrong-unit', clean?: boolean }

const VULGAR: Record<string, string> = {
  '1/2': '½', '1/4': '¼', '3/4': '¾', '1/3': '⅓', '2/3': '⅔', '1/5': '⅕', '2/5': '⅖',
  '3/5': '⅗', '4/5': '⅘', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞', '1/10': '⅒', '1/9': '⅑',
}
const SPELLINGS: Record<string, string[]> = {
  'cm': ['centimetres', 'centimeters', 'CM', 'cms'], 'm': ['metres', 'M'], 'km': ['kilometres', 'kilometers'],
  'mm': ['millimetres'], 'kg': ['kilograms', 'kilos', 'KG'], 'g': ['grams', 'grammes'],
  'cm²': ['cm^2', 'cm2', 'cm squared', 'square cm', 'square centimetres', 'centimetres squared', 'sq cm'],
  'm²': ['m^2', 'm2', 'm squared', 'square metres', 'metres squared'],
  'cm³': ['cm^3', 'cm3', 'cm cubed', 'cubic cm', 'cubic centimetres'],
  'g/cm³': ['g/cm^3', 'g/cm3', 'grams per cm cubed', 'g per cm³', 'g cm^-3'],
  'litres': ['l', 'L', 'litre', 'ltr'], 'km/h': ['kph', 'kmh', 'km/hr', 'km per hour', 'kilometres per hour', 'kmph'],
  'mph': ['miles per hour', 'miles/hour', 'MPH'], 'm/s': ['ms^-1', 'metres per second', 'm/sec', 'm per s', 'mps'],
  'm/s²': ['ms^-2', 'm/s^2', 'm/s/s', 'metres per second squared'],
  'minutes': ['mins', 'min', 'm'], 'hours': ['hrs', 'h', 'hr', 'hour'], 's': ['seconds', 'secs', 'sec'],
  '°': [' degrees', ' deg', ''], 'days': ['day', ''], '%': [' percent', ' per cent', 'pc'], 'p': [' pence', ''],
}
const WRONG_UNITS: Record<string, string[]> = {
  'cm': ['cm²', 'mm', 'kilometres', 'kg'], 'cm²': ['cm', 'cm³', 'm²', 'square metres'], 'cm³': ['cm²', 'litres'],
  'm': ['cm', 'centimetres', 'm²'], 'g': ['kg', 'kilograms'], 'kg': ['g', 'grams'], 'km': ['m', 'miles'],
  'km/h': ['mph', 'm/s', 'km'], 'minutes': ['hours', 'seconds'], 'litres': ['ml', 'millilitres'],
}

const strip = (s: string) => s.replace(/<sup>2<\/sup>/g, '²').replace(/<sup>3<\/sup>/g, '³')
  .replace(/<sup>([^<]*)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()

/** An exact p/q for a short decimal, in lowest terms. */
function asFraction(n: number): [number, number] | null {
  for (let q = 2; q <= 20; q++) {
    const p = Math.round(n * q)
    if (Math.abs(p / q - n) < 1e-12) return [p, q]
  }
  return null
}

function numeric(u: Unit): Probe[] {
  const a = strip(u.answer)
  const m = a.match(/^([£$]?)(-?\d+(?:\.\d+)?)\s*(.*)$/)
  if (!m) return []
  const [, cur, num, unit] = m
  const n = Number(num)
  const w = (v: string) => `${cur}${v}${unit ? ' ' + unit : ''}`
  const out: Probe[] = []
  const R = (tag: string, typed: string) => out.push({ tag, typed, want: 'right', clean: true })
  const W = (tag: string, typed: string) => out.push({ tag, typed, want: 'wrong' })
  R('self', a); R('full stop', a + '.'); R('leading =', '= ' + a); R('x = n', 'x = ' + a)
  R('x is n', 'x is ' + a); R('about', '≈ ' + a); R('brackets', `(${num})`.concat(unit ? ' ' + unit : ''))
  R('capital sentence', 'Answer: ' + a); R('nbsp', a.replace(/ /g, '\u00a0'))
  R('bold digits (fullwidth)', a.replace(/\d/g, d => String.fromCharCode(0xff10 + +d)))
  if (n > 0) R('plus sign', w('+' + num))
  if (n < 0) for (const s of ['−', '–', '—', '‐', '‑', '- ', '﹣']) R('minus ' + s, w(s + num.slice(1)))
  if (Math.abs(n) < 1 && num.includes('.')) R('no leading zero', w(num.replace('0.', '.')))
  if (!num.includes('.')) R('.0', w(num + '.0'))
  if (n >= 1000) {
    const [i, d] = num.split('.')
    const g = (sep: string) => i.replace(/\B(?=(\d{3})+$)/g, sep) + (d ? '.' + d : '')
    R('comma thousands', w(g(','))); R('space thousands', w(g(' '))); R('thin space thousands', w(g('\u2009')))
    const e = i.length - 1
    R('standard form ×', w(`${Number((n / 10 ** e).toPrecision(12))} × 10^${e}`))
    R('standard form x sup', w(`${Number((n / 10 ** e).toPrecision(12))} x 10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[e]}`))
  }
  R('working then answer', `${n + 3} - 3 = ${a}`); R('product then answer', `2 x ${n / 2} = ${a}`)
  R('fraction working', `${2 * n}/2 = ${a}`)
  R('subject and working', `x = ${n + 3} - 3 = ${a}`)
  const f = asFraction(n)
  if (f && n > 0 && u.form !== 'decimal' && !u.skills.includes('rounding')) {
    const [p, q] = f, whole = Math.floor(p / q), r = p - whole * q
    R('fraction', w(`${p}/${q}`)); R('fraction ⁄', w(`${p}⁄${q}`))
    if (whole) { R('mixed', w(`${whole} ${r}/${q}`)); if (VULGAR[`${r}/${q}`]) R('mixed ½', w(`${whole}${VULGAR[`${r}/${q}`]}`)) }
    else if (VULGAR[`${p}/${q}`]) R('½', w(VULGAR[`${p}/${q}`]))
  }
  for (const s of SPELLINGS[unit] ?? []) { R(`unit ${unit}→${s}`, `${num} ${s}`.replace(/\s+/g, ' ')); R(`unit glued ${unit}→${s}`, `${num}${s.trim()}`) }
  for (const s of WRONG_UNITS[unit] ?? []) out.push({ tag: `wrong unit ${unit}→${s}`, typed: `${num} ${s}`, want: 'wrong-unit' })
  if (n !== 0) {
    const k = n + 1 + 3 * (u.tol ?? 0)
    W('n or k', `${num} or ${k}`); W('k or n', `${k} or ${num}`); W('n and k', `${num} and ${k}`); W('n, k', `${num}, ${k}`); W('n,k', `${num},${k}`)
    W('n/k list', `${num} / ${k}`); W('n to k', `${num} to ${k}`); W('n-k', `${num}-${k}`); W('n ± 5', `${num} ± 5`)
    if (n !== 1) { W('√n', `√${num}`); W('sqrt n', `sqrt(${num})`); W('n²', `${num}²`); W('n^2', `${num}^2`) }
    W('n × 2', `${num} × 2`); W('n*2', `${num}*2`); W('n x 2', `${num} x 2`); W('n + 1', `${num} + ${k}`); W('n/2', `${num}/2`); W('n ÷ 2', `${num} ÷ 2`)
    W('nx', `${num}x`); W('nπ', `${num}π`); W('n√2', `${num}√2`); W('n:2', `${num}:2`); W('n × 10^3', `${num} × 10^3`); W('n = k', `${num} = ${k}`)
    W('-n', `-${num}`.replace('--', '')); W('n.5.6', `${num}${num.includes('.') ? '' : '.0'}.6`)
    W('n remainder', `${num} remainder 2`); W('n r 2', `${num} r 2`)
    if (unit !== '%') W('n%', `${num}%`)
    W('n million', `${num} million`); W('n k', `${num}k`)
    W('> n', `> ${num}`); W('n/0', `${num}/0`)
  }
  return out
}

function fraction(u: Unit): Probe[] {
  const a = strip(u.answer); const m = a.match(/^(-?)(?:(\d+) )?(\d+)\/(\d+)$/)
  if (!m) return []
  const s = m[1], whole = Number(m[2] ?? 0), num = Number(m[3]), q = Number(m[4]), p = whole * q + num
  const out: Probe[] = []
  const R = (tag: string, typed: string) => out.push({ tag, typed, want: 'right', clean: true })
  const W = (tag: string, typed: string) => out.push({ tag, typed, want: 'wrong' })
  const pre = m[2] ? `${s}${m[2]} ` : s
  R('self', a); R('full stop', a + '.'); R('spaces round /', `${pre}${num} / ${q}`); R('⁄', `${pre}${num}⁄${q}`); R('∕', `${pre}${num}∕${q}`)
  R('leading =', '= ' + a); R('x = ', 'x = ' + a); R('P(A) = ', 'P(A) = ' + a); R('p=', 'p=' + a); R('÷', `${pre}${num}÷${q}`); R('over', `${pre}${num} over ${q}`)
  if (!m[2]) { R('(p)/(q)', `${s}(${p})/(${q})`); R('outer brackets', `(${a})`); R('backslash', `${s}${p}\\${q}`) }
  if (s) { R('-(p/q)', `-(${p}/${q})`); R('p/-q', `${p}/-${q}`); for (const d of ['−', '–', '—', '- ']) R('minus ' + d, d + a.slice(1)) }
  if (VULGAR[`${num}/${q}`]) { R('½', `${s}${m[2] ?? ''}${VULGAR[`${num}/${q}`]}`); if (m[2]) R('2 ½', `${s}${m[2]} ${VULGAR[`${num}/${q}`]}`) }
  if (m[2]) { R('no brackets +', `${s}${m[2]}  ${num}/${q}`); R('and', `${s}${m[2]} and ${num}/${q}`) }
  R('working = answer', `${2 * p}/${2 * q} = ${a}`)
  if (!u.simplest && !u.form) { R('×3', `${s}${3 * p}/${3 * q}`); if (p > q && !m[2]) R('as mixed', `${s}${Math.floor(p / q)} ${p % q}/${q}`) }
  if (p !== q) W('q/p', `${s}${q}/${p}`)
  W('p/q or', `${a} or 1/97`); W('or p/q', `1/97 or ${a}`); W('p/q x', `${a}x`); W('p/q/2', `${a}/2`); W('p/q + 1', `${a} + 1`); W('p/q × 2', `${a} × 2`)
  W('p/q²', `${a}²`); W('√', `√(${a})`); W('p/q %', `${a}%`); W('whole glued', `3 ${p}/${q}`); W('-', s ? a.slice(1) : '-' + a); W('p only', `${s}${p}`); W('/q', `/${q}`)
  // A different fraction close by: right value to three places, wrong answer.
  for (let d = 2; d <= 60; d++) { const c = Math.round(p / q * d); if (c && c * q !== p * d && Math.abs(c / d - p / q) <= 0.001) { W('near fraction', `${s}${c}/${d}`); break } }
  return out
}

function ratio(u: Unit): Probe[] {
  const p = strip(u.answer).split(':').map(x => x.trim()); const out: Probe[] = []
  const R = (tag: string, typed: string) => out.push({ tag, typed, want: 'right', clean: true })
  const W = (tag: string, typed: string) => out.push({ tag, typed, want: 'wrong' })
  R('self', p.join(':')); R('spaced', p.join(' : ')); R('full stop', p.join(':') + '.'); R('to', p.join(' to ')); R('∶', p.join('∶')); R(';', p.join(';')); R('=', '= ' + p.join(':'))
  R('ratio is', 'ratio = ' + p.join(':')); R('A:B = ', 'A:B = ' + p.join(':')); R('equals working', p.map(x => +x * 2).join(':') + ' = ' + p.join(':'))
  W('reversed', [...p].reverse().join(':')); W('third part', p.join(':') + ':1'); W('letter', p.join(':') + 'x'); W('squared', p.join(':') + '²'); W('or', p.join(':') + ' or 1:97'); W('+1', p.join(':') + '+1')
  return p[0] === p[1] ? out.filter(x => x.tag !== 'reversed') : out
}

function coordinate(u: Unit): Probe[] {
  const m = strip(u.answer).match(/^\(\s*([^,]+?)\s*,\s*([^,]+?)\s*\)$/); if (!m) return []
  const [, x, y] = m; const out: Probe[] = []
  const R = (tag: string, typed: string) => out.push({ tag, typed, want: 'right', clean: true })
  const W = (tag: string, typed: string) => out.push({ tag, typed, want: 'wrong' })
  R('self', `(${x},${y})`); R('no brackets', `${x}, ${y}`); R('full stop', `(${x}, ${y}).`); R('x=,y=', `x = ${x}, y = ${y}`); R('x= y=', `x = ${x} y = ${y}`); R('x= and y=', `x = ${x} and y = ${y}`)
  R('[ ]', `[${x}, ${y}]`); R(';', `(${x}; ${y})`); R('space only', `(${x} ${y})`); R('letter', `B(${x}, ${y})`); R('letter =', `B = (${x}, ${y})`); R('one bracket', `(${x}, ${y}`); R('{ }', `{${x}, ${y}}`)
  R('.0', `(${x}${x.includes('.') ? '' : '.0'}, ${y})`); R('trailing comma', `(${x}, ${y}),`)
  if (/^-?\d+\.5$/.test(x)) { const w = Math.trunc(+x); R('½', `(${w || (+x < 0 ? '-' : '')}½, ${y})`); R('mixed', w ? `(${w} 1/2, ${y})` : `(${+x < 0 ? '-' : ''}1/2, ${y})`) }
  for (const d of ['−', '–', '—']) if ((x + y).includes('-')) R('minus ' + d, `(${x}, ${y})`.replace(/-/g, d))
  if (x !== y) { W('swapped', `(${y}, ${x})`); W('y=,x=', `y = ${x}, x = ${y}`); R('y first, named', `y = ${y}, x = ${x}`) }
  W('three', `(${x}, ${y}, 0)`); W('letter', `(${x}x, ${y}y)`); W('or', `(${x}, ${y} or 97)`); W('squared', `(${x}², ${y}²)`.replace('0²', '3')); W('+', `(${x}, ${y}+1)`)
  return out
}

function set(u: Unit): Probe[] {
  const t = strip(u.answer).split(/\s*,\s*/).filter(Boolean); const out: Probe[] = []
  const R = (tag: string, typed: string) => out.push({ tag, typed, want: 'right', clean: true })
  const W = (tag: string, typed: string) => out.push({ tag, typed, want: 'wrong' })
  const init = t.slice(0, -1).join(', '), last = t[t.length - 1]
  R('self', t.join(', ')); R('reversed', [...t].reverse().join(', ')); R('spaces', t.join(' ')); R('tight', t.join(',')); R(';', t.join('; ')); R('braces', `{${t.join(', ')}}`); R('( )', `(${t.join(', ')})`); R('[ ]', `[${t.join(', ')}]`)
  R('full stop', t.join(', ') + '.'); R('and', `${init} and ${last}`); R(', and', `${init}, and ${last}`); R('&', `${init} & ${last}`); R('or', `${init} or ${last}`); R('x= each', t.map(v => `x = ${v}`).join(', ')); R('x= each or', t.map(v => `x = ${v}`).join(' or '))
  R('trailing comma', t.join(', ') + ','); R('newline', t.join('\n')); R('repeat', [...t, t[0]].join(', ')); R('/', t.join('/')); R('、', t.join('，'))
  if (t.join().includes('-') && t.length === 2) { R('±', '±' + t[1]); R('x=±', 'x = ±' + t[1]); R('em dash', t.join(', ').replace('-', '—')); R('+', `${t[0]}, +${t[1]}`) }
  W('one missing', t.slice(1).join(', ')); W('one extra', [...t, '97'].join(', ')); W('decimal joined', t.join('.'))
  return out
}

function algebra(u: Unit): Probe[] {
  const a = strip(u.answer); const out: Probe[] = []
  const R = (tag: string, typed: string) => out.push({ tag, typed, want: 'right', clean: true })
  const W = (tag: string, typed: string) => out.push({ tag, typed, want: 'wrong' })
  R('self', a); R('no spaces', a.replace(/\s/g, '')); R('capitals', a.toUpperCase()); R('full stop', a + '.'); R('leading =', '= ' + a)
  const caret = a.replace(/([²³⁴⁵⁶])/g, c => '^' + '²³⁴⁵⁶'.indexOf(c).toString().replace(/\d/, d => String(+d + 2)))
  R('caret', caret)
  for (const d of ['−', '–', '—']) if (/[-−]/.test(a)) R('minus ' + d, a.replace(/[-−]/g, d))
  if (/^x\s*[<>≤≥]/.test(a)) {
    const [v, op, b] = a.split(/\s*([<>≤≥])\s*/), fl: any = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' }
    R('flipped', `${b} ${fl[op]} ${v}`); R('ascii op', a.replace('≤', '<=').replace('≥', '>=')); R('=<', a.replace('≤', '=<').replace('≥', '=>')); R('html', a.replace('<', '&lt;')); R('.0', a + '.0')
    W('wrong op', `${v} ${fl[op]} ${b}`); W('bound x', a + 'x'); W('strictness', `${v} ${{ '<': '≤', '>': '≥', '≤': '<', '≥': '>' }[op as '<']} ${b}`); W('equals', `x = ${b}`); W('extra bound', `-97 < ${a}`); W('or', `${a} or x = 97`)
    return out
  }
  const sol = [...a.matchAll(/([xy]) = ([−-]?\d+)/g)]
  if (sol.length === 2 && !/[²^]/.test(a)) {
    const [[, v1, n1], [, v2, n2]] = sol
    for (const j of [', ', ' and ', ' or ', '; ', ' ', ' & ', '\n']) { R(`sol joined "${j.trim() || 'space'}"`, `${v1} = ${n1}${j}${v2} = ${n2}`); R(`sol reversed "${j.trim() || 'space'}"`, `${v2} = ${n2}${j}${v1} = ${n1}`) }
    if (v1 === v2) { for (const j of [', ', ' and ', ' or ']) { R(`x = a${j}b`, `x = ${n1}${j}${n2}`); R(`bare a${j}b`, `${n1}${j}${n2}`); R(`bare rev${j}`, `${n2}${j}${n1}`) } } else W('swapped values', `x = ${n2}, y = ${n1}`)
    W('one only', `${v1} = ${n1}`); W('one more', `${a}, x = 97`)
    return out
  }
  if (/[a-z]/i.test(a) && /[+\-−]/.test(a) && !/^\w+$/.test(a)) {
    const i = Math.max(a.lastIndexOf('+'), a.lastIndexOf('-'), a.lastIndexOf('−'))
    W('last sign flipped', a.slice(0, i) + (a[i] === '+' ? '-' : '+') + a.slice(i + 1))
    W('extra term', a + ' + 1'); W('or another', a + ' or 97'); W('= other', a + ' = 97')
    if (!a.includes('=')) { R('times signs', caret.replace(/(\d)([a-z(])/g, '$1×$2')); R('* signs', caret.replace(/(\d)([a-z(])/g, '$1*$2')); R('· signs', caret.replace(/(\d)([a-z(])/g, '$1·$2')); if (!/[/√]/.test(a)) R('y = in front', 'y = ' + a) }
    else { R('rhs reordered', caret.replace(/= ?(-?\w+) ([+-]) (\w+)$/, (_m, p, s, q) => `= ${s === '-' ? '-' : ''}${q} ${p.startsWith('-') ? '- ' + p.slice(1) : '+ ' + p}`)); W('no subject swap', a.replace('y =', 'x =')) }
    if (!/[=/√(]/.test(a)) { const t = caret.replace(/\s/g, '').replace(/−/g, '-').match(/[+-]?[^+-]+/g)!; R('terms reversed', t.reverse().map(x => /^[+-]/.test(x) ? x : '+' + x).join('').replace(/^\+/, '')) }
    if (/^\([^)]*\)[²^]/.test(a)) R('completed square terms swapped', caret.replace(/^\((\w) ([+−-]) (\w+)\)(.*)$/, (_m, x, s, n, r) => s === '+' ? `(${n} + ${x})${r}` : `(-${n} + ${x})${r}`))
  }
  if (/\^|[²³]/.test(a) && !/10\^/.test(a)) { R('power in brackets', caret.replace(/\^(\d+)/g, '^($1)')); R('**', caret.replace(/\^/g, '**')); W('caret dropped', caret.replace(/\^/g, '')) }
  if (/√/.test(a)) { R('sqrt()', a.replace(/√(\d+)/g, 'sqrt($1)').replace(/√\(/g, 'sqrt(')); R('sqrt n', a.replace(/√(\d+)/g, 'sqrt $1')); R('sqrtn', a.replace(/√(\d+)/g, 'sqrt$1')); R('root n', a.replace(/√(\d+)/g, 'root $1')); R('×√', a.replace(/(\d)√/g, '$1 × √')) }
  if (/π/.test(a)) { R('pi', a.replace('π', 'pi')); R('π first', a.replace(/(\d+)π/, 'π$1')); R('π × n', a.replace(/(\d+)π/, 'π × $1')); R('no unit', a.replace(/ ?cm.*/, '')) }
  if (/10\^/.test(a)) {
    const [f, e] = a.split(/\s*×\s*10\^/); const ee = e.replace('−', '-')
    for (const x of ['x', 'X', '*', '·', '⋅', '.', '✕', '✖']) R(`sf ${x}`, `${f} ${x} 10^${ee}`)
    R('sf (power)', `${f} x 10^(${ee})`); R('sf raised', `${f}×10${[...ee].map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('')}`); R('sf **', `${f}*10**${ee}`); R('sf E', `${f}E${ee}`); R('sf = ', `= ${f} x 10^${ee}`); R('sf ^ spaced', `${f} x 10 ^ ${ee}`); R('sf unit', `${f} x 10^${ee} m`); R('sf +power', ee.startsWith('-') ? a : `${f} x 10^+${ee}`); R('sf working', `${+f * 10} x 10^${+ee - 1} = ${f} x 10^${ee}`)
    W('sf other power', `${f} x 10^${-+ee}`); W('sf shifted', `${+f * 10} x 10^${+ee - 1}`); W('sf ordinary', String(Number(`${f}e${ee}`)))
  }
  if (/^-?\d+\.\d+( ?cm)?$/.test(a)) { R('+0', a.replace(/^(\S+)/, '$1').trim()); if (!u.skills.includes('rounding') && !u.skills.includes('significant_figures')) R('trailing zero', a.replace(/^(\S+)/, '$10')); R('no lead 0', a.replace(/^0\./, '.')); R('£', '£' + a); R('comma decimals', a.replace(/^(\d)(\d{3})/, '$1,$2')) }
  if (/^[A-D](, [A-D])+$/.test(a)) { R('letters spaces', a.replace(/,/g, '')); R('letters glued', a.replace(/, /g, '')); R('letters <', a.replace(/,/g, ' <')); R('letters ;', a.replace(/,/g, ';')); R('letters then', a.replace(/,/g, ' then')); W('letters reversed', a.split(', ').reverse().join(', ')) }
  if (/^-?\d+(, -?\d+)+$/.test(a)) { R('list spaces', a.replace(/,/g, '')); R('list <', a.replace(/,/g, ' <')); R('list ;', a.replace(/,/g, ';')); W('list reversed', a.split(', ').reverse().join(', ')) }
  if (/^[A-Z]+$/.test(a)) { R('lower', a.toLowerCase()); if (a.length === 1) { R('Shop X', 'Shop ' + a); R('quoted', `"${a}"`) } }
  if (/^\d+ : \d+$/.test(a)) R('tight ratio', a.replace(/ /g, ''))
  if (/^\d+\/\d+$/.test(a)) { R('⁄', a.replace('/', '⁄')); if (VULGAR[a]) R('½', VULGAR[a]); W('or', a + ' or 1/97') }
  if (/^\(.*,.*\)$/.test(a)) R('no brackets', a.slice(1, -1))
  return out
}

const BUILD: Record<string, (u: Unit) => Probe[]> = { numeric, fraction, ratio, coordinate, set, expression: algebra, exact: algebra }

function units(q: any): Unit[] {
  const skills = q.skill_ids ?? []
  const base = { id: q.id, skills }
  if (!q.parts?.length) {
    if (q.mc_options?.length) return []
    const r = renderQuestion(q.question_template, q.answer_template, q.traps ?? [], q.explanation ?? '', q.parameters ?? {})
    return [{ ...base, answer: r.answer, type: q.answer_type, tol: q.tolerance, traps: r.traps, simplest: q.requires_simplest ?? false, template: q.answer_template, subjects: q.answer_subjects, form: q.requires_fraction_form, rounded: r.answerRounded }]
  }
  const r = renderMultiPartQuestion(q.question_template, q.parts, q.parameters ?? {})
  return q.parts.flatMap((p: any, i: number): Unit[] => {
    const one = (s: any, x: any): Unit => ({ ...base, skills: p.skill_ids ?? skills, answer: x.answer, type: s.answer_type, tol: s.tolerance ?? null, traps: x.traps, simplest: s.requires_simplest ?? false, template: s.answer_template, subjects: s.answer_subjects, form: s.requires_fraction_form, rounded: x.answerRounded })
    if (p.answer_type === 'grid_draw' || p.mc_options?.length) return []
    if (p.answer_type === 'multi_blank') return p.blanks.map((b: any, j: number) => one(b, r.parts[i].blanks![j]))
    return [one(p, r.parts[i])]
  })
}

async function main() {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const rows: any[] = []
  for (let from = 0; ; from += 1000) {
    let query = sb.from('questions').select('*').order('id').range(from, from + 999)
    if (!DRAFTS) query = query.eq('is_published', true)
    const { data, error } = await query
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < 1000) break
  }
  let s = 7
  Math.random = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296

  type Hit = { ids: Set<string>, tried: Set<string>, examples: string[] }
  const groups = new Map<string, Hit>()
  let probes = 0, slots = 0
  for (const q of rows) for (let d = 0; d < DRAWS; d++) {
    let us: Unit[] = []
    try { us = units(q) } catch { continue }
    for (const u of us) {
      if (d === 0) slots++
      for (const p of BUILD[u.type]?.(u) ?? []) {
        probes++
        const r: CheckResult = checkAnswer(p.typed, u.answer, u.type as any, u.tol, u.traps, u.simplest, u.template, u.subjects, u.form, roundingContext(u.skills, u.rounded))
        const why = p.want === 'right' ? (!r.correct ? 'REJECTED' : p.clean && r.unitsIssue ? 'UNIT FLAGGED' : null)
          : p.want === 'wrong' ? (r.correct ? 'ACCEPTED' : null)
          : r.correct && r.unitsIssue !== 'wrong' ? 'WRONG UNIT NOT NOTICED' : null
        const key = `${u.type.padEnd(10)} ${p.tag}`
        const g = groups.get(key) ?? { ids: new Set(), tried: new Set(), examples: [] }
        groups.set(key, g)
        g.tried.add(u.id)
        if (!why) continue
        if (!g.ids.has(u.id)) g.examples.push(`${why} "${p.typed}" for "${strip(u.answer)}" (${u.id.slice(0, 8)})${r.trap?.response ? ' [trap]' : ''}`)
        g.ids.add(u.id)
      }
    }
  }
  console.log(`${rows.length} questions, ${slots} answers, ${probes} probes`)
  const bad = [...groups].filter(([, g]) => g.ids.size).sort(([a], [b]) => a.localeCompare(b))
  console.log(`${bad.length} of ${groups.size} rewrites disagree somewhere\n`)
  for (const [k, g] of bad) {
    console.log(`${k} — ${g.ids.size}/${g.tried.size}: ${g.examples[0].replace(/\n/g, '⏎')}`)
    if (ALL) g.examples.slice(1).forEach(e => console.log('      ' + e.replace(/\n/g, '⏎')))
  }
}
main().catch(e => { console.error(e); process.exit(1) })
