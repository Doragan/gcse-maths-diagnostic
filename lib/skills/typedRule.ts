import type { RuleAsk } from '../../data/investigations/types'
import { readRule } from './ladder'
import { apply, fmt } from './machine'
import type { TypedReply } from './typedExpression'

// ─────────────────────────────────────────────────────────────────────────────
// A sequence's term-to-term rule, typed in the student's own words (sequences,
// section 1; review, 2026-12-31). The ladder's reader makes sense of the words
// (readRule); this says what a wrong one does to the terms on screen.
//
// The three answers the step used to offer as choices are still answered by
// name: the number alone, "it goes down", and n − 7.
// ─────────────────────────────────────────────────────────────────────────────

const DOING = { '×': 'Multiplying by', '÷': 'Dividing by', '+': 'Adding', '−': 'Subtracting' } as const
const VERB = { '×': 'Multiply', '÷': 'Divide', '+': 'Add', '−': 'Subtract' } as const

const DOWN = /\b(down|falls?|falling|drops?|dropping|decreas\w*|smaller|lower|less|reduc\w*|descend\w*)\b/
const UP = /\b(up|rises?|rising|grows?|growing|increas\w*|bigger|higher|larger|more|ascend\w*)\b/
/** A number in figures or words, "7s" and "sevens" too. */
const NUMBER = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten)(e?s)?\b/
/** Adding a number below 0: "+ −7", "add negative 7". Subtracting one is the other way round. */
const PLUS_MINUS = /(?:\+|\badd(?:s|ed|ing)?\b|\bplus\b)\s*\(?\s*(?:-|\bminus\b|\bnegative\b)\s*(\d+(?:\.\d+)?)\)?/
const MINUS_MINUS = /(?:-|\bminus\b|\bsubtract(?:s|ed|ing)?\b|\btak(?:e|es|ing) away\b)\s*\(?\s*(?:-|\bminus\b|\bnegative\b)\s*(\d+(?:\.\d+)?)\)?/

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9
/** A result to say back: 3.29 for 23 ÷ 7. */
const shown = (v: number) => (close(v, Math.round(v * 100) / 100) ? fmt(Math.round(v * 100) / 100) : `about ${fmt(Math.round(v * 100) / 100)}`)

export function ruleReply(ask: RuleAsk, raw: string): TypedReply {
  const { op, by, terms } = ask
  const right: TypedReply = { right: true, why: '', misconception: '', counted: true }
  const wrong = (why: string, misconception = ''): TypedReply => ({ right: false, why, misconception, counted: true })
  /** Not a rule yet: asked for again, and not counted as a try. */
  const unread = (why: string): TypedReply => ({ right: false, why, misconception: '', counted: false })

  const t = raw.toLowerCase().replace(/[‐‑‒–—−]/g, '-').replace(/\s+/g, ' ').trim()
    // "Take 7 away" is "take away 7", and in "x − 7" the x is the term, not a times sign.
    .replace(/\btak(?:e|es|ing) (\S+) (?:away|off)\b/, 'take away $1')
    .replace(/^x ?(?=[-+*×÷/])/, '')
  const falling = terms[1] < terms[0]
  const adds = op === '+' || op === '−'

  // n − 7, or the nth term itself: a rule from a term's place, not from the term before.
  if (/(^|[^a-z])n([^a-z]|$)/.test(t) || /\bnth\b/.test(t)) {
    const place = /^n ?- ?(\d+(?:\.\d+)?)$/.exec(t)
    return wrong(place
      ? `In a rule with n in it, n is the term's place in the sequence. The first term would be 1 − ${place[1]} = ${fmt(1 - Number(place[1]))}, and here it is ${fmt(terms[0])}.`
      : 'A rule with n in it works from a term\'s place in the sequence. This question wants what you do to one term to get the next.')
  }

  const alone = /^(\d+(?:\.\d+)?)$/.exec(t)
  if (alone) {
    return Number(alone[1]) === by && adds
      ? wrong(`${alone[1]} is how much each step is, but not whether to add it or take it away.`)
      : wrong(`${alone[1]} is only a number. Say what you do with it to get from one term to the next.`)
  }

  let read = readRule(t)
  const [plus, minus] = [PLUS_MINUS.exec(t), MINUS_MINUS.exec(t)]
  if (plus) read = { kind: 'op', op: '−', k: Number(plus[1]) }
  else if (minus) read = { kind: 'op', op: '+', k: Number(minus[1]) }
  // "Goes down by 7", "down in sevens": which way and how much, with no sign or verb of its own.
  else if (read === null && NUMBER.test(t) && DOWN.test(t) !== UP.test(t)) {
    read = readRule(`${DOWN.test(t) ? 'subtract' : 'add'} ${t.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)e?s\b/g, '$1')}`)
  }

  if ((read === null || (read.kind === 'op' && read.k === null)) && !NUMBER.test(t) && DOWN.test(t) !== UP.test(t)) {
    if (DOWN.test(t) === falling) return wrong('That is true of the sequence, but it does not say how much by.')
    return wrong(`This sequence goes ${falling ? 'down' : 'up'}: ${fmt(terms[0])} to ${fmt(terms[1])}.`)
  }
  if (read?.kind === 'mixed') return wrong(`It takes just one calculation to get from ${fmt(terms[0])} to ${fmt(terms[1])}.`)
  if (read === null || read.kind !== 'op') {
    return unread('Say what you do to one term to get the next: add, subtract, multiply or divide, and by how much.')
  }

  const { op: did, k } = read
  if (k === null) return wrong(`${VERB[did]} how much? Put the number in too.`.replace(/^(Multiply|Divide) how/, '$1 by how'))
  if (did === op && close(k, by)) return right
  if (k === 0 && did === '÷') return wrong('Nothing can be divided by 0.')

  const got = apply({ kind: did, by: k }, terms[0])
  const doing = `${DOING[did]} ${shown(k)}`
  // Right for the first step only: a jump, not the rule.
  if (close(got, terms[1])) {
    const second = apply({ kind: did, by: k }, terms[1])
    if (close(second, terms[2])) return right
    return wrong(`${doing} takes ${fmt(terms[0])} to ${fmt(terms[1])}, but it takes ${fmt(terms[1])} to ${shown(second)}, not ${fmt(terms[2])}.`)
  }
  const otherWay = adds && close(k, by) && (did === '+' || did === '−')
  return wrong(`${doing} would take ${fmt(terms[0])} to ${shown(got)}, not ${fmt(terms[1])}.`, otherWay ? 'sign_error' : '')
}
