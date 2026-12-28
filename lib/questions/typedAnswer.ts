// ─────────────────────────────────────────────────────────────────────────────
// Reading an answer as TYPED, before anything is compared.
//
// The grader compared a tidied string or the first number it could find. Swept
// against the live bank on 2026-12-28 (scripts/audit-awkward-answers.ts), that
// failed in both directions:
//
//   marked wrong   "½" for 0.5, "3/4 kg", "14 - 3 = 11", "11." on an exact
//                  answer, "2 and 3" for a set, "x = 2, x = 3" for "x = 2 or x = 3"
//   marked right   "√11", "11 × 2", "11 or 12" and "11x", all for 11
//   lost a mark    "75.5 kilograms" for 75.5 kg, told it was the wrong unit
//
// Everything here works on the typing. Whether a value is the right one is
// answerChecker's business.
// ─────────────────────────────────────────────────────────────────────────────

/** The commonest answer there is, with nothing in it to tidy. */
const PLAIN_DECIMAL = /^-?\d+(?:\.\d+)?$/

const VULGAR: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5',
  '⅙': '1/6', '⅚': '5/6', '⅐': '1/7', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅑': '1/9', '⅒': '1/10',
}
const VULGAR_CLASS = `[${Object.keys(VULGAR).join('')}]`
const WHOLE_AND_VULGAR = new RegExp(`(\\d)\\s*(${VULGAR_CLASS})`, 'g')
const VULGAR_AND_LETTER = new RegExp(`(${VULGAR_CLASS})(?=[a-z](?![a-z]))`, 'gi')
const ANY_VULGAR = new RegExp(VULGAR_CLASS, 'g')

/**
 * The same answer in the characters the readers know. Phones, word processors
 * and other keyboards offer several characters for one symbol, and punctuation
 * around an answer is not part of it. Spaces are kept: they still matter to a
 * mixed number and to a list.
 *
 * No lookbehind in any pattern in this file: a browser that cannot read one
 * (Safari before 16.4) fails on the whole file, and practice pages load it.
 */
export function tidyTyped(raw: string): string {
  if (PLAIN_DECIMAL.test(raw)) return raw
  return raw
    // Full-width characters, as some keyboards type them: １１ → 11, ，→ ,
    .replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    // Hyphens and dashes that normalise() does not know: ‐ ‑ ‒ — ― ﹣
    .replace(/[\u2010-\u2012\u2014\u2015\ufe63]/g, '-')
    .replace(/[⁄∕]/g, '/')
    .replace(/∶/g, ':')
    .replace(/(\d)\\(?=\d)/g, '$1/')
    // A raised dot is multiplication, except a "·" tight between two figures:
    // "2·5" is how older UK papers print 2.5, so it is left unread.
    .replace(/[✕✖⨯⋅∙•]/g, '×')
    .replace(/(\s)·(?=\s)/g, '$1×')
    .replace(/·(?=10(?:\^|\*\*|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]))/g, '×')
    .replace(/(^|\D)·/g, '$1×')
    .replace(/·(?=\D)/g, '×')
    .replace(/\*\*/g, '^')
    // x^(2) and 10^+4 are x^2 and 10^4. Not before a figure: x^(2)3 is not x^23.
    .replace(/\^\s*\(\s*\+?(-?\d+)\s*\)(?!\s*\d)/g, '^$1')
    .replace(/\^\s*\+(?=\d)/g, '^')
    .replace(WHOLE_AND_VULGAR, (_m, d: string, v: string) => `${d} ${VULGAR[v]}`)
    // "½x" is (1/2)x. As "1/2x" it could be 1/(2x).
    .replace(VULGAR_AND_LETTER, v => `(${VULGAR[v]})`)
    .replace(ANY_VULGAR, v => VULGAR[v])
    .replace(/=</g, '≤')
    .replace(/([a-z0-9)]\s*)=>/gi, '$1≥')
    .replace(/(^|[^a-z])(?:sqrt|root)\s*(?=[\d(])/gi, '$1√')
    // Punctuation round the answer: "= 11", "≈ 11", "11.", "2, 3,"
    .replace(/^\s*(?:[=≈≃~∴]\s*)+/, '')
    .replace(/(\S)[\s.,;]+$/, '$1')
}

/**
 * The answer at the end of a line of working: "14 - 3 = 11" → "11",
 * "x = 5" → "5", "P(A or B) = 2/7" → "2/7". An examiner marks the last value.
 *
 * Several answers ("x = 2 or x = 3") are not one line of working and come back
 * untouched, as does an inequality.
 */
export function finalValue(typed: string): string {
  if (!typed.includes('=') || /[<>!≤≥]/.test(typed)) return typed
  const parts = typed.split('=')
  const last = parts[parts.length - 1].trim()
  const before = parts.slice(0, -1).join('=').replace(/\bp\s*\([^)]*\)/gi, 'P')
  if (!last || /\b(?:and|or)\b|[;&]|,(?!\d{3})/i.test(before)) return typed
  // "11 = x", the other way round.
  if (parts.length === 2 && /^[a-z]$/i.test(last)) return parts[0].trim()
  return last
}

/** "(to 2 d.p.)", "3 sf", "correct to 1 decimal place" after a number. */
const ACCURACY_NOTE =
  /(\d[^\d]*?)[\s,]*(?:\(\s*|\s)(?:(?:correct|rounded)\s+)?(?:to\s+)?\d+\s*(?:d\.?\s?p|s\.?\s?f|decimals?(?:\s+places?)?|sig(?:nificant)?\s*fig(?:ure)?s?)\.?\s*\)?$/i

/** Remove a note saying how the answer was rounded, so its figure is not read as a second value. */
export const dropAccuracyNote = (typed: string): string => typed.replace(ACCURACY_NOTE, '$1')

/** A word that changes or joins the number in front of it. Read with its spaces, so "11 oranges" is fine. */
const CHANGES_THE_NUMBER =
  /\d\s*(?:k|thousand|million|billion|or|and|times|plus|minus|remainder|rem|r|over|squared|cubed|half|dozen)\b/i

const NUMBER = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`
const ONE_NUMBER = new RegExp(String.raw`^(\D*?)([+-]?)(?:(\d+_\d+/\d+)|((?:${NUMBER})/-?(?:${NUMBER}))|(${NUMBER}))(.*)$`)

/**
 * The ONE number an answer states, as "11", "-3.5", "3/4" or "2_1/3", or null
 * when it does not state exactly one.
 *
 * `norm` is the normalised answer and `typed` the same answer with its spaces.
 * Words and units round the number are fine ("about 11", "11 books",
 * "3/4 kg"). Anything that makes it a different value, or offers a choice of
 * values, is not.
 */
export function oneNumber(norm: string, typed: string): string | null {
  if (CHANGES_THE_NUMBER.test(typed)) return null
  const s = norm
    .replace(/^(?:minus|negative)(?=[\d(])/, '-')
    // Brackets round the number, or round each part of a fraction.
    .replace(/^([^\d(]*)\(([+-]?[\d.,/_]+)\)(?!\d)/, '$1$2')
    .replace(/\/\((-?[\d.]+)\)/, '/$1')
  const m = ONE_NUMBER.exec(s)
  if (!m) return null
  const [, before, sign, mixed, fraction, plain, after] = m

  // In front: nothing, or words. "√", "<" and a bare letter ("x11") are not.
  const lead = before.replace(/[:'"“”(]/g, '')
  if (!/^[a-z]*$/.test(lead) || /^[a-z]$/.test(lead.replace(/:$/, '')) && !before.includes(':')) return null
  if (/sin|cos|tan|log|than|atleast|atmost/.test(lead)) return null

  // Behind: a unit or words, with the unit's own power taken off first.
  const rest = after
    .replace(/(mm|cm|km|m|ft|in|s)\^?-?[123](?![\d.])/g, '$1')
    .replace(/[()?!'"“”]/g, '')
  if (/[\d+*√∛π:<>≤≥±^=,;|~·&_.]/.test(rest.replace(/([a-z])\./g, '$1'))) return null
  if (/-(?![a-z])|^-/.test(rest)) return null
  if (rest.startsWith('/') && !/^\/(?:[a-z]{2,}|[hsgml](?![a-z]))/.test(rest)) return null
  // A lone letter is a unit or it is algebra: "11m" but not "11x".
  if (/^[^mgshlpctd](?![a-z])/.test(rest) && /^[a-z]/.test(rest) || /^[xyz]/.test(rest)) return null

  const minus = sign === '-'
  if (mixed) return Number(mixed.split('/')[1]) === 0 ? null : (minus ? '-' : '') + mixed
  if (fraction) {
    const [top, bottom] = fraction.replace(/,/g, '').split('/')
    if (Number(bottom) === 0) return null
    const negative = minus !== bottom.startsWith('-')
    return `${negative ? '-' : ''}${top}/${bottom.replace('-', '')}`
  }
  return (minus ? '-' : '') + plain.replace(/,/g, '')
}

/** Move the point of a typed decimal: ("250", -2) → "2.50". Exact, so no float slips in. */
export function shiftPoint(num: string, places: number): string {
  const [, sign, whole, dec = ''] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(num) ?? []
  if (whole === undefined) return num
  const at = whole.length + places
  const digits = (whole + dec).padStart(whole.length + dec.length + Math.max(0, 1 - at), '0')
  const cut = Math.max(1, at)
  const padded = digits.padEnd(cut, '0')
  const tail = padded.slice(cut)
  return `${sign}${padded.slice(0, cut).replace(/^0+(?=\d)/, '')}${tail ? '.' + tail : ''}`
}

/**
 * Units in their short form, however they were written: "kilograms" → "kg",
 * "square centimetres" and "cm squared" → "cm²", "miles per hour" → "mph".
 * Read the long names whole: the old list found "grams" inside "kilograms" and
 * took a mark off for the wrong unit.
 */
export function shortUnits(text: string): string {
  if (PLAIN_DECIMAL.test(text)) return text
  return text
    .replace(/<sup>([^<]*)<\/sup>/gi, '^$1')
    .replace(/<[^>]+>/g, '')
    .replace(/kilomet(?:re|er)s?|\bkms\b/gi, 'km')
    .replace(/centimet(?:re|er)s?/gi, 'cm')
    .replace(/(\d\s*)cms\b/gi, '$1cm')
    .replace(/millimet(?:re|er)s?/gi, 'mm')
    .replace(/kilogram(?:me)?s?|kilos?\b/gi, 'kg')
    .replace(/(\d\s*)kgs\b/gi, '$1kg')
    .replace(/milligram(?:me)?s?/gi, 'mg')
    .replace(/millilit(?:re|er)s?/gi, 'ml')
    .replace(/centilit(?:re|er)s?/gi, 'cl')
    .replace(/(\d)\s*(?:ltrs?|l)\b/gi, '$1 litres')
    .replace(/grammes?/gi, 'grams')
    .replace(/(?:miles?|m)\s*(?:per|an|\/)\s*h(?:ou)?r\b/gi, 'mph')
    .replace(/km\s*(?:per|an|\/)\s*(?:h(?:ou)?r|h)\b|k(?:m)?ph\b|kmh(?:\^?-1)?\b/gi, 'km/h')
    .replace(/met(?:re|er)s?\s*(?:per|\/)\s*s(?:ec(?:ond)?)?\b/gi, 'm/s')
    .replace(/(^|[^a-z])(?:m\s*(?:per|\/)\s*s(?:ec(?:ond)?)?\b|ms\^?-1)/gi, '$1m/s')
    .replace(/(\d\s*)mps\b/gi, '$1m/s')
    .replace(/m\/s\s*(?:\/\s*s\b|\^?2|²|squared|per\s*s(?:ec(?:ond)?)?\b)/gi, 'm/s²')
    .replace(/(^|[^a-z])ms\^?-2/gi, '$1m/s²')
    .replace(/met(?:re|er)s?/gi, 'm')
    .replace(/(?:square|sq\.?)\s*([ckm]?m)\b/gi, '$1²')
    .replace(/(?:cubic|cu\.?)\s*([ckm]?m)\b/gi, '$1³')
    .replace(/([ckm]?m)\s*(?:squared|\^?2(?!\d))/gi, '$1²')
    .replace(/([ckm]?m)\s*(?:cubed|\^?3(?!\d))/gi, '$1³')
    .replace(/(^|[^a-z])(?:grams?|g)\s*(?:per|\/)\s*(cm³|ml)/gi, '$1g/$2')
    .replace(/(^|[^a-z])g\s*cm\^?-3/gi, '$1g/cm³')
    .replace(/(\d)\s*hour\b/gi, '$1 hours')
    .replace(/per\s*cent/gi, '%')
    .replace(/(\d\s*)pc\b/gi, '$1%')
}

/**
 * Several named values as a sorted list: "x=-2orx=-1", "x=-1,x=-2" and
 * "x=-2,-1" are all ["x=-1", "x=-2"]. Takes normalised strings. `subject` is
 * the letter to give a value typed with none. Null unless every item is a
 * plain number for a known letter and there are at least two.
 */
export function readSolutions(norm: string, subject: string | null): string[] | null {
  const items = norm
    .replace(/and|or|[;&]/g, ',')
    .replace(/([^,])(?=[a-z]=)/g, '$1,')
    .split(',')
    .filter(Boolean)
  let letter = subject
  const out: string[] = []
  for (const item of items) {
    const m = /^(?:([a-z])=)?([+-]?|±)(\d+(?:\.\d+)?|\d+\/\d+|\d+_\d+\/\d+)$/.exec(item)
    if (!m) return null
    letter = m[1] ?? letter
    if (!letter) return null
    const value = /[/_]/.test(m[3]) ? m[3] : String(Number(m[3]))
    if (m[2] !== '-') out.push(`${letter}=${value}`)
    if (m[2] === '-' || m[2] === '±') out.push(`${letter}=-${value}`)
  }
  return out.length >= 2 ? out.sort() : null
}

/** Are these the same solutions, whatever joins them and whatever order they are in? */
export function sameSolutions(a: string, b: string): boolean {
  const letters = (s: string) => new Set([...s.matchAll(/([a-z])=/g)].map(m => m[1]))
  const only = (s: Set<string>) => (s.size === 1 ? [...s][0] : null)
  const sb = readSolutions(b, null)
  if (!sb) return false
  const sa = readSolutions(a, only(letters(b)))
  return sa !== null && sa.join() === sb.join()
}

/**
 * An ordered list as its items: "D, C, A, B", "D C A B" and "D then C then A
 * then B" are one list. Null when there are not at least two.
 */
export function orderedItems(typed: string): string[] | null {
  const items = typed.trim().toLowerCase().split(/\s*(?:[,;]|\bthen\b)\s*|\s+/).filter(Boolean)
  return items.length >= 2 ? items : null
}
