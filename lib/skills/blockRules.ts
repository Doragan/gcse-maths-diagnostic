import { misconceptions } from '../../data/misconceptions'
import type { Block, BlockChoice, SolveStep } from '../../data/investigations/types'
import { normalise } from '../questions/answerChecker'
import { sameAlgebraicValue } from '../questions/expressionEquivalence'
import { expressionReply } from './typedExpression'
import { ruleReply } from './typedRule'
import { clockReply, clockText, minutesOf, readClock } from './clockTime'
import { inRange, numberText, ordinaryText, readStandardForm, sameValue, sfText, standardFormReply } from './standardForm'
import { fractionReply, fractionText, lowestTerms, parseFraction, sameAsWritten, sameSize } from './typedFraction'
import { barHeight, drawReply } from './barDrawing'
import { apply, fmt, opText, run } from './machine'
import { BOX_KINDS } from './machineBlock'
import { signed, STEP_KINDS } from './patternBlock'

// ─────────────────────────────────────────────────────────────────────────────
// The rules every block keeps, wherever it is used — a section of an
// investigation or a worked-example stop. For the tests: each pushes what it
// finds wrong onto `problems`. Moved out of investigationBlocks.test.ts so
// lib/skills/workedExample.test.ts holds its blocks to the same rules.
// ─────────────────────────────────────────────────────────────────────────────

const known = new Set(misconceptions.map(m => m.id))
export function checkChoice(c: BlockChoice, where: string, problems: string[]) {
  if (new Set(c.options).size !== c.options.length) problems.push(`${where}: two options read the same`)
  if (c.correct < 0 || c.correct >= c.options.length) problems.push(`${where}: no right option`)
  if (c.wrong.length !== c.options.length) problems.push(`${where}: ${c.wrong.length} responses, ${c.options.length} options`)
  if (c.misconception.length !== c.options.length) problems.push(`${where}: misconceptions do not line up`)
  c.options.forEach((_, k) => {
    if (k === c.correct) {
      if (c.wrong[k] !== '') problems.push(`${where}: the right option has a wrong response`)
      if (c.misconception[k] !== '') problems.push(`${where}: the right option is tagged`)
    } else if ((c.wrong[k] ?? '').trim().length < 10) {
      problems.push(`${where}: option ${k} has no response`)
    }
    const tag = c.misconception[k]
    if (tag && !known.has(tag)) problems.push(`${where}: unknown misconception "${tag}"`)
  })
}

function checkStep(s: SolveStep, where: string, problems: string[]) {
  if (!s.move.trim() || !s.line.trim()) problems.push(`${where}: a line or move is empty`)
  const ask = s.ask
  if (ask?.kind === 'choose') {
    const lines = [s.line, ...ask.wrong.map(w => w.line)]
    if (ask.wrong.length === 0) problems.push(`${where}: a choice with nothing to choose between`)
    if (ask.yesNo && (ask.wrong.length !== 1 || !ask.prompt)) problems.push(`${where}: a yes or no needs its question, and one wrong answer`)
    if (ask.sort) {
      const given = [ask.sort.is, ...ask.wrong.map(w => w.kind ?? '')]
      if (!ask.prompt || [...given].sort().join('|') !== [...ask.sort.kinds].sort().join('|')) {
        problems.push(`${where}: sorting into ${ask.sort.kinds.join(', ')}, but the answers are ${given.join(', ')}`)
      }
    }
    if (new Set(lines).size !== lines.length) problems.push(`${where}: two lines offered read the same: ${lines.join(' | ')}`)
    for (const w of ask.wrong) {
      if (w.why.trim().length < 10) problems.push(`${where}: "${w.line}" has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
    }
  }
  if (ask?.kind === 'type' && ask.expression) {
    if (`${ask.before}${ask.answer}${ask.after}` !== s.line) {
      problems.push(`${where}: "${ask.before}[${ask.answer}]${ask.after}" is not "${s.line}"`)
    }
    // Read as algebra, or an answer in another form, or equal but not
    // simplified, is never recognised: the grader would only match it as text.
    if (sameAlgebraicValue(normalise(ask.answer), normalise(ask.answer)) === null) {
      problems.push(`${where}: the grader cannot read the answer ${ask.answer} as algebra`)
    }
    const wrong = ask.wrong ?? []
    wrong.forEach((w, k) => {
      if (w.why.trim().length < 10) problems.push(`${where}: ${w.value} has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
      // Readable by the grader, and not the answer in another form.
      const same = sameAlgebraicValue(normalise(w.value), normalise(ask.answer))
      if (same === null) problems.push(`${where}: the grader cannot read ${w.value}`)
      if (same) problems.push(`${where}: a named wrong answer, ${w.value}, is equal to the answer`)
      if (wrong.some((o, j) => j < k && sameAlgebraicValue(normalise(o.value), normalise(w.value)))) {
        problems.push(`${where}: ${w.value} named twice`)
      }
      // Typed as it is written, it gets its own words.
      if (expressionReply(ask, s.move, w.value).why !== w.why) problems.push(`${where}: ${w.value} is not answered as itself`)
    })
  }
  if (ask?.kind === 'type' && ask.clock) {
    if (`${ask.before}${ask.answer}${ask.after}` !== s.line) {
      problems.push(`${where}: "${ask.before}[${ask.answer}]${ask.after}" is not "${s.line}"`)
    }
    // Written as the 24-hour clock writes it, so the line shows it that way.
    const answer = minutesOf(readClock(ask.answer))
    if (answer === null || clockText(answer) !== ask.answer) problems.push(`${where}: the answer ${ask.answer} is not a 24-hour time`)
    const wrong = ask.wrong ?? []
    wrong.forEach((w, k) => {
      if (w.why.trim().length < 10) problems.push(`${where}: ${w.value} has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
      // Read as hours and minutes, with no am or pm (the box is the 24-hour
      // clock's), and not the answer written another way.
      const read = readClock(w.value)
      if (read.kind !== 'time' || read.meridiem !== null) problems.push(`${where}: ${w.value} cannot be read as hours and minutes`)
      if (answer !== null && minutesOf(read) === answer) problems.push(`${where}: a named wrong time, ${w.value}, is the answer`)
      if (wrong.some((o, j) => {
        const before = readClock(o.value)
        return j < k && read.kind === 'time' && before.kind === 'time' && before.h === read.h && before.m === read.m
      })) {
        problems.push(`${where}: ${w.value} named twice`)
      }
      // Typed as it is written, it gets its own words.
      if (clockReply(ask, s.move, w.value).why !== w.why) problems.push(`${where}: ${w.value} is not answered as itself`)
    })
  }
  if (ask?.kind === 'type' && ask.standardForm) {
    if (`${ask.before}${ask.answer}${ask.after}` !== s.line) {
      problems.push(`${where}: "${ask.before}[${ask.answer}]${ask.after}" is not "${s.line}"`)
    }
    // In standard form, and written as the page writes it, so the line shows it that way.
    const answer = readStandardForm(ask.answer)
    if (!answer || !inRange(answer.first)) problems.push(`${where}: the answer ${ask.answer} is not in standard form`)
    else if (sfText(ordinaryText(answer.first), answer.power) !== ask.answer) problems.push(`${where}: the answer ${ask.answer} is not written as the page writes it`)
    const wrong = ask.wrong ?? []
    wrong.forEach((w, k) => {
      if (w.why.trim().length < 10) problems.push(`${where}: ${w.value} has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
      // Read as a number times a power of 10, written as the page writes it,
      // and not the answer itself. The answer's value written another way, 14 × 10⁶
      // for 1.4 × 10⁷, may have its own words, as long as they say it has the right value.
      const read = readStandardForm(w.value)
      if (!read) {
        problems.push(`${where}: ${w.value} cannot be read as a number times a power of 10`)
        return
      }
      if (sfText(ordinaryText(read.first), read.power) !== w.value) problems.push(`${where}: ${w.value} is not written as the page writes it`)
      if (answer && sameValue(read.value, answer.value) && (inRange(read.first) || !/has the right value/.test(w.why))) {
        problems.push(`${where}: a named wrong answer, ${w.value}, has the answer's value`)
      }
      if (wrong.some((o, j) => j < k && o.value === w.value)) problems.push(`${where}: ${w.value} named twice`)
      // Typed as it is written, it gets its own words.
      if (standardFormReply(ask, s.move, w.value).why !== w.why) problems.push(`${where}: ${w.value} is not answered as itself`)
    })
  }
  if (ask?.kind === 'rule') {
    // The rule is the one the terms follow, and the line it leaves is read as right.
    const made = ask.terms.slice(0, -1).map(t => apply({ kind: ask.op, by: ask.by }, t))
    if (ask.terms.length < 3 || made.some((v, k) => Math.abs(v - ask.terms[k + 1]) > 1e-9)) {
      problems.push(`${where}: ${ask.op} ${ask.by} does not make ${ask.terms.join(', ')}`)
    }
    if (!s.line.startsWith(ask.before) || !ruleReply(ask, s.line.slice(ask.before.length)).right) {
      problems.push(`${where}: "${s.line}" is not marked right`)
    }
  }
  if (ask?.kind === 'draw') {
    if (!ask.prompt.trim()) problems.push(`${where}: nothing says what to draw`)
    const { grid } = ask
    if (grid.mode !== 'bars' || grid.elements.length !== 1) problems.push(`${where}: a drawing step is one bar on a chart`)
    // On a line of the chart, above its foot and no higher than its top: the
    // canvas can draw nothing else.
    const drawable = (h: number) => h > grid.y.min && h <= grid.y.max && Number.isInteger((h - grid.y.min) / grid.y.step)
    const drawn = (h: number) => drawReply(ask, s.move, [{ x: grid.elements[0].x, y: h }])
    const answer = barHeight(ask)
    if (!drawable(answer) || !drawn(answer).right) problems.push(`${where}: the bar wanted, ${answer} high, cannot be drawn`)
    const heights = (ask.wrong ?? []).map(w => w.value)
    if (heights.includes(answer)) problems.push(`${where}: a named wrong bar is the right one`)
    if (new Set(heights).size !== heights.length) problems.push(`${where}: a wrong bar named twice`)
    for (const w of ask.wrong ?? []) {
      if (w.why.trim().length < 10) problems.push(`${where}: a bar ${w.value} high has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
      if (!drawable(w.value)) problems.push(`${where}: a bar ${w.value} high cannot be drawn`)
      // Drawn at that height, it gets its own words.
      else if (drawn(w.value).why !== w.why) problems.push(`${where}: a bar ${w.value} high is not answered as itself`)
    }
  }
  if (ask?.kind === 'type' && ask.fraction) {
    // The box sits where the fraction goes, so the line shows it stacked: {3/4}.
    if (`${ask.before}{${ask.answer}}${ask.after}` !== s.line) {
      problems.push(`${where}: "${ask.before}[{${ask.answer}}]${ask.after}" is not "${s.line}"`)
    }
    // Two whole numbers, in its lowest terms where only that is right.
    const answer = parseFraction(ask.answer)
    if (!answer || fractionText(answer) !== ask.answer) problems.push(`${where}: the answer ${ask.answer} is not a fraction as the page writes it`)
    else if ((ask.simplest ?? true) && !lowestTerms(answer)) problems.push(`${where}: the answer ${ask.answer} is not in its simplest form`)
    const wrong = ask.wrong ?? []
    wrong.forEach((w, k) => {
      if (w.why.trim().length < 10) problems.push(`${where}: ${w.value} has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
      const read = parseFraction(w.value)
      if (!read || fractionText(read) !== w.value) {
        problems.push(`${where}: ${w.value} is not a fraction as the page writes it`)
        return
      }
      if (answer && sameAsWritten(read, answer)) problems.push(`${where}: a named wrong fraction, ${w.value}, is the answer`)
      // Where any equal fraction is right, naming one would say a right answer is wrong.
      if (answer && !(ask.simplest ?? true) && sameSize(read, answer)) problems.push(`${where}: a named wrong fraction, ${w.value}, is the answer's size`)
      if (wrong.some((o, j) => j < k && o.value === w.value)) problems.push(`${where}: ${w.value} named twice`)
      // Opened with itself, as the student typed it (memory: a trap names its own answer).
      if (!w.why.startsWith(`{${w.value}} `)) problems.push(`${where}: the reply to ${w.value} does not open with it`)
      // Typed as it is written, it gets its own words.
      if (fractionReply(ask, s.move, w.value).why !== w.why) problems.push(`${where}: ${w.value} is not answered as itself`)
    })
  }
  if (ask?.kind === 'type' && !ask.expression && !ask.clock && !ask.standardForm && !ask.fraction) {
    // The box sits where the number goes, so the line has to read the same:
    // the number as typed, or with its thousands grouped, 52 000, as a page
    // that writes big numbers that way shows it (standard form, 2026-12-20).
    const shown = [`${ask.before}${ask.answer}${ask.after}`, `${ask.before}${numberText(ask.answer)}${ask.after}`]
    if (!shown.includes(s.line)) {
      problems.push(`${where}: "${ask.before}[${ask.answer}]${ask.after}" is not "${s.line}"`)
    }
    // A number a student can type exactly: no recurring decimals.
    if (Math.abs(ask.answer * 100 - Math.round(ask.answer * 100)) > 1e-9) {
      problems.push(`${where}: ${ask.answer} cannot be typed exactly`)
    }
    const values = (ask.wrong ?? []).map(w => w.value)
    if (values.includes(ask.answer)) problems.push(`${where}: a named wrong number is the answer`)
    if (new Set(values).size !== values.length) problems.push(`${where}: a wrong number named twice`)
    for (const w of ask.wrong ?? []) {
      if (w.why.trim().length < 10) problems.push(`${where}: ${w.value} has no response`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception "${w.misconception}"`)
    }
  }
}

function checkTable(b: Extract<Block, { kind: 'ratioTable' }>, where: string, problems: string[]) {
  if (b.rows.length < 2 || b.rows.length !== b.start.length) problems.push(`${where}: rows and the given column do not line up`)
  const [first] = b.start
  if (!Number.isInteger(first) || first < 2) problems.push(`${where}: the given column must start at a whole number from 2`)
  if (!Number.isInteger(b.target) || b.target === first) problems.push(`${where}: target ${b.target}`)
  // The multiplier is typed, so it has to stop; and so does every amount it makes.
  const k = b.target / first
  if (Math.abs(k * 100 - Math.round(k * 100)) > 1e-9) problems.push(`${where}: the multiplier ${k} does not stop`)
  b.start.forEach((v, r) => {
    const made = v * k
    if (Math.abs(made * 100 - Math.round(made * 100)) > 1e-9) problems.push(`${where}: the new ${b.rows[r].name} ${made} does not stop`)
  })
  if (b.after.length === 0) problems.push(`${where}: nothing shown after`)
}

/**
 * A ladder climbs from its first row, one power at a time, then carries on
 * down from just below it without a gap — each row is the one above ÷ the base.
 */
function checkLadder(b: Extract<Block, { kind: 'ladder' }>, where: string, problems: string[]) {
  if (!Number.isInteger(b.base) || b.base < 2) problems.push(`${where}: base ${b.base}`)
  if (b.up.length < 2) problems.push(`${where}: fewer than two rows going up, so no rule to find`)
  if (b.up.some((n, j) => !Number.isInteger(n) || n < 2 || (j > 0 && n !== b.up[j - 1] + 1))) {
    problems.push(`${where}: up rows ${b.up.join(', ')}`)
  }
  if (b.down.length === 0 || b.down[0] !== b.up[0] - 1) problems.push(`${where}: the down rows do not start just below the first`)
  if (b.down.some((n, j) => j > 0 && n !== b.down[j - 1] - 1)) problems.push(`${where}: down rows ${b.down.join(', ')}`)
  // Going down is what carries the ladder past b¹, so it is always asked.
  if (b.rules && (!b.rules.includes('down') || new Set(b.rules).size !== b.rules.length)) problems.push(`${where}: rules ${b.rules.join(', ')}`)
}

/**
 * A machine to build: boxes a list can offer, whole numbers all the way along,
 * and every named wrong box or number one the student could not mean as right,
 * its response opening with it as typed (a box as its label, "+ 5").
 */
function checkMachine(b: Extract<Block, { kind: 'machine' }>, where: string, problems: string[]) {
  const n = b.ops.length
  if (n === 0 || n > 2) problems.push(`${where}: ${n} boxes (one or two fit)`)
  if (b.ops.some(op => !(BOX_KINDS as readonly string[]).includes(op.kind))) problems.push(`${where}: a box the list cannot offer`)
  if (b.wrongBoxes.length !== n || b.otherBox.length !== n || b.wrongValues.length !== n) {
    problems.push(`${where}: wrongBoxes, otherBox and wrongValues do not line up with the boxes`)
  }
  if (!/^[a-z]$/.test(b.letter) || !b.start.includes(`${b.letter} = ${fmt(b.input)}`)) {
    problems.push(`${where}: the letter going in is not one letter given its value in the start`)
  }
  const values = run(b.ops, b.input)
  if (values.some(v => !Number.isInteger(v))) problems.push(`${where}: a number along the machine is not whole`)
  for (const w of [...b.wrongBoxes, ...b.wrongValues].flat()) {
    if (w.misconception && !known.has(w.misconception)) problems.push(`${where}: unknown misconception ${w.misconception}`)
  }
  b.wrongBoxes.forEach((ws, k) => ws.forEach(w => {
    if (w.value.kind === b.ops[k].kind && w.value.by === b.ops[k].by) problems.push(`${where} box ${k + 1}: a named wrong box is the right one`)
    if (!w.why.startsWith(opText(w.value))) problems.push(`${where} box ${k + 1}: \"${w.why}\" does not open with ${opText(w.value)}`)
  }))
  b.otherBox.forEach((t, k) => { if (/\d/.test(t)) problems.push(`${where} box ${k + 1}: the hint for any other box has a number in it`) })
  b.wrongValues.forEach((ws, j) => ws.forEach(w => {
    if (w.value === values[j + 1]) problems.push(`${where} out of box ${j + 1}: a named wrong number is the right one`)
    if (!w.why.startsWith(fmt(w.value))) problems.push(`${where} out of box ${j + 1}: \"${w.why}\" does not open with ${fmt(w.value)}`)
  }))
  if (!b.after.trim()) problems.push(`${where}: nothing said after`)
}

function checkPattern(b: Extract<Block, { kind: 'pattern' }>, where: string, problems: string[]) {
  const { rows, step, stepAfter } = b
  if (b.letter !== undefined && !/^[a-z]$/.test(b.letter)) problems.push(`${where}: the letter that changes is not one letter`)
  if (rows.length < 4) problems.push(`${where}: ${rows.length} rows, too few for a pattern either side of the step`)
  if (stepAfter < 2 || stepAfter > rows.length - 1) problems.push(`${where}: the step is asked after ${stepAfter} rows`)
  if (!(STEP_KINDS as readonly string[]).includes(step.op.kind) || step.op.by <= 0) problems.push(`${where}: the step is not + or − a number`)
  rows.forEach((r, k) => {
    const at = `${where} row ${k + 1}`
    if (!Number.isInteger(r.answer)) problems.push(`${at}: ${r.answer} is not whole`)
    if (!r.line.trim()) problems.push(`${at}: no line`)
    // The pattern holds the whole way down: the point of the rows past the step.
    if (k > 0 && r.answer - rows[k - 1].answer !== signed(step.op)) problems.push(`${at}: the step from the row above is not ${opText(step.op)}`)
    if (k > 0 && r.value - rows[k - 1].value !== -1) problems.push(`${at}: the number changing does not go down by 1`)
    const seen = new Set<number>()
    for (const w of r.wrong) {
      if (w.value === r.answer) problems.push(`${at}: a named wrong value is the answer`)
      if (seen.has(w.value)) problems.push(`${at}: ${w.value} named twice`)
      seen.add(w.value)
      if (!w.why.startsWith(fmt(w.value))) problems.push(`${at}: "${w.why}" does not open with ${fmt(w.value)}`)
      if (w.misconception && !known.has(w.misconception)) problems.push(`${at}: unknown misconception ${w.misconception}`)
    }
  })
  for (const w of step.wrong) {
    if (signed(w.value) === signed(step.op)) problems.push(`${where} step: a named wrong step is the right one`)
    if (!w.why.startsWith(opText(w.value))) problems.push(`${where} step: "${w.why}" does not open with ${opText(w.value)}`)
    if (w.misconception && !known.has(w.misconception)) problems.push(`${where} step: unknown misconception ${w.misconception}`)
  }
  if (/\d/.test(step.other)) problems.push(`${where} step: the hint for any other step has a number in it`)
  if (!b.after.trim()) problems.push(`${where}: nothing said after`)
}

export function checkBlock(b: Block, where: string, problems: string[]) {
  if (!b.label.trim() || !b.intro.trim()) problems.push(`${where}: no label or intro`)
  if (b.kind !== 'ratioTable' && b.kind !== 'ladder' && b.kind !== 'split' && !b.start.trim()) problems.push(`${where}: nothing to start from`)
  if (b.kind === 'ratioTable') checkTable(b, where, problems)
  if (b.kind === 'machine') checkMachine(b, where, problems)
  if (b.kind === 'pattern') checkPattern(b, where, problems)
  if (b.kind === 'ladder') checkLadder(b, where, problems)
  if (b.kind === 'split') {
    // Every step a whole number, so the rows in between can be typed exactly.
    const r = Math.round(b.base ** (1 / b.parts))
    if (r < 2 || r ** b.parts !== b.base) problems.push(`${where}: ${b.base} is not a whole number to the power ${b.parts}`)
    if (!b.after.trim()) problems.push(`${where}: nothing said after`)
  }
  if (b.kind === 'solve') {
    if (b.steps.length === 0) problems.push(`${where}: a solution with no lines`)
    // The question's chart and a picture of the working are not both drawn: which is help would be anyone's guess.
    if (b.chart && b.figure) problems.push(`${where}: a chart and a figure`)
    b.steps.forEach((s, k) => {
      if (s.opensFigure && s.opens === undefined) problems.push(`${where} step ${k + 1}: a second picture with no second example`)
    })
    b.steps.forEach((s, k) => checkStep(s, `${where} step ${k + 1}`, problems))
    b.steps.forEach((s, k) => {
      if (s.opens === undefined) return
      if (k === 0) problems.push(`${where}: the first step opens an example, but the question already does`)
      if (s.ask) problems.push(`${where} step ${k + 1}: a step that opens an example is asked`)
      if (!s.opens.trim()) problems.push(`${where} step ${k + 1}: an example opened with no question`)
    })
  }
  if (b.kind === 'mistake') {
    if (b.wrongAt < 0 || b.wrongAt >= b.lines.length) problems.push(`${where}: the slip is not one of the lines`)
    if (b.notHere.length !== b.lines.length) problems.push(`${where}: notHere does not line up with the lines`)
    b.notHere.forEach((t, k) => {
      if (k === b.wrongAt ? t !== '' : t.trim().length < 10) problems.push(`${where}: line ${k + 1}'s response`)
    })
    checkChoice(b.reason, `${where} reason`, problems)
    if (b.fix.length === 0) problems.push(`${where}: the slip is never put right`)
  }
  if (b.kind === 'compare') {
    if (b.methods.length < 2) problems.push(`${where}: nothing to compare`)
    for (const m of b.methods) if (m.lines.length === 0) problems.push(`${where}: ${m.name} has no lines`)
    checkChoice(b.question, `${where} question`, problems)
    if (b.explain.length === 0) problems.push(`${where}: no explanation`)
  }
}
