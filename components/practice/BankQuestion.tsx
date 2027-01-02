'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import {
  renderQuestion, type Parameters, type RenderedQuestion, type TrapTemplate,
} from '../../lib/questions/paramEngine'
import { checkAnswer, checkerAdvice } from '../../lib/questions/answerChecker'
import { roundingContext } from '../../lib/questions/rounding'
import { buildOptions, renderMcOptions } from '../../lib/questions/multipleChoice'
import { isScalarAnswerType, type FractionForm, type ScalarAnswerType } from '../../lib/questions/answerTypes'
import { colors, font, radius, primaryButton, secondaryButton } from '../../lib/styles'
import { drawFresh, hasNegative } from '../../lib/skills/checkValues'
import type { CalculatorMode } from '../../lib/questions/calculator'
import { calculatorCardLabel } from '../../lib/questions/calculatorPreference'
import { getQualification } from '../../lib/skills/qualificationPreference'

// ─────────────────────────────────────────────────────────────────────────────
// One question from the bank, rendered and marked wherever it is needed.
//
// Written for the investigation's section checks, which used to carry their own
// hand-authored questions. Those duplicated the bank and got none of what makes
// a bank question good: parameters, the verification harness, and above all the
// authored TRAPS, which say why a particular wrong answer is wrong and carry
// the misconception id that reaches the teacher's Common mistakes surface.
//
// WHAT THIS DELIBERATELY DOES NOT DO: record an attempt. A question answered
// while the explanation is still on the screen is not evidence of independent
// mastery, which is the whole reason an investigation ends by handing the
// student to the real practice loop instead. Nothing here touches
// practice_attempts; the caller is told the outcome and decides what it means.
//
// It handles SCALAR answer types only. A multi-part or grid_draw question is
// refused rather than half-rendered — see MultiPartQuestion and GridCanvas.
// ─────────────────────────────────────────────────────────────────────────────

type Row = {
  id: string
  question_template: string
  answer_template: string
  answer_type: string
  tolerance: number | null
  requires_simplest: boolean | null
  requires_fraction_form: FractionForm | null
  parameters: Parameters | null
  traps: TrapTemplate[] | null
  explanation: string | null
  answer_subjects: string[] | null
  /** For the grader: an unrounded answer is wrong where rounding is the skill. */
  skill_ids: string[] | null
  parts: unknown
  question_type: string | null
  mc_options: string[] | null
  /** Shown above the prompt as a quiet label: see calculatorCardLabel. */
  calculator: CalculatorMode | null
}

export type BankQuestionOutcome = {
  questionId: string
  correct: boolean
  /** The misconception the authored trap names, when one matched. */
  misconception: string | null
}

type Props = {
  questionId: string
  /** Called once per submitted answer. The caller decides what it counts for. */
  onAnswered?: (outcome: BankQuestionOutcome) => void
  /**
   * Called when there is no question to show — unpublished, deleted, or a
   * shape this cannot render (multi-part, grid_draw).
   *
   * Not cosmetic. A caller that gates progress on "every check answered" will
   * wait forever for a check that never appeared, which is exactly how a
   * multi-part question silently made one section of the investigation
   * impossible to leave.
   */
  onUnavailable?: () => void
  /** Offered after an answer: the same question on fresh numbers. */
  allowAnother?: boolean
  /**
   * Text whose numbers this question must not simply repeat — an
   * investigation section's own question, worked through just above the check.
   * A draw whose every number is in it is redrawn (lib/skills/checkValues.ts),
   * on the first roll and on every "Try another" — which also redraws the
   * question just shown. Several texts are each compared on their own: a
   * section's question first, then a row of its table, a worked block, its
   * card — where no draw keeps clear of them all, the earlier ones win.
   */
  avoidNumbersOf?: string | readonly string[]
  /** Only draws with a negative number in the answer: see Check in data/investigations/types.ts. */
  negativeAnswer?: boolean
}

export default function BankQuestion({
  questionId, onAnswered, onUnavailable, allowAnother = true, avoidNumbersOf, negativeAnswer = false,
}: Props) {
  const [row, setRow] = useState<Row | null>(null)
  // Held in a ref so the load effect does not re-run when the caller passes a
  // fresh closure, which would re-fetch the question on every render. Assigned
  // in an effect rather than during render, which React forbids.
  const onUnavailableRef = useRef(onUnavailable)
  useEffect(() => { onUnavailableRef.current = onUnavailable })
  // A ref for the same reason: a new string must not re-fetch the question.
  const avoidRef = useRef(avoidNumbersOf)
  useEffect(() => { avoidRef.current = avoidNumbersOf })
  /** The question on screen, so "Try another" does not draw it again. */
  const shownRef = useRef<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [rendered, setRendered] = useState<RenderedQuestion | null>(null)
  const [typed, setTyped] = useState('')
  /**
   * The options, for a multiple-choice question (null otherwise). Checks used
   * to show these as a bare text box, so a question like "which pack is better
   * value?" could not be one (proportion section 3, review 2026-11-29).
   */
  const [options, setOptions] = useState<string[] | null>(null)
  /** The option chosen, to mark it once checked. */
  const [picked, setPicked] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<
    {
      correct: boolean
      answer: string
      response: string | null
      /** The checker's own advice — a unit, a rounding, a form — when it has any. */
      advice: string | null
      explanation: string
    } | null
  >(null)

  /**
   * Draw a fresh set of parameter values and render the question against them.
   *
   * Through the engine's own renderQuestion, which is what the practice page
   * uses. Rendering the prompt and answer by hand is not enough: a trap in the
   * bank carries an answer TEMPLATE, and checkAnswer normalises trap.answer,
   * so handing it unrendered rows throws on undefined — which is exactly what
   * the first version of this component did.
   */
  const roll = useCallback((q: Row) => {
    const draw = () => renderQuestion(
      q.question_template,
      q.answer_template,
      q.traps ?? [],
      q.explanation,
      q.parameters ?? {},
    )
    // Nor the question just shown, on "Try another".
    // In order of how much each matters, for a space where nothing keeps clear
    // of them all: the section's question, the question just shown, then the
    // rest of what the section has on screen.
    const avoid = avoidRef.current
    const [first, ...rest] = typeof avoid === 'string' ? [avoid] : avoid ?? []
    const next = drawFresh(draw, [first, shownRef.current, ...rest], r => !negativeAnswer || hasNegative(r.answer))
    shownRef.current = next.question
    setRendered(next)
    // A multiple-choice question's options, built from THIS roll the way the
    // practice page builds them: its answer and traps, or the author's own
    // list, shuffled. Null for a question answered by typing.
    setOptions(q.question_type === 'multiple_choice'
      ? buildOptions(next.answer, next.traps, renderMcOptions(q.mc_options, next.generatedValues))
      : null)
    setPicked(null)
    setTyped('')
    setVerdict(null)
  }, [negativeAnswer])

  useEffect(() => {
    let live = true
    ;(async () => {
      const { data, error } = await supabase
        .from('questions')
        .select('id, question_template, answer_template, answer_type, tolerance, '
          + 'requires_simplest, requires_fraction_form, parameters, traps, parts, explanation, '
          + 'answer_subjects, skill_ids, question_type, mc_options, calculator')
        .eq('id', questionId)
        .eq('is_published', true)
        .maybeSingle()
      if (!live) return
      const q = data as unknown as Row | null
      if (error || !q || q.parts || !isScalarAnswerType(q.answer_type)) {
        setFailed(true)
        onUnavailableRef.current?.()
        return
      }
      setRow(q)
      roll(q)
    })()
    return () => { live = false }
  }, [questionId, roll])

  // A check that cannot load is not worth a broken box on the page: the
  // section simply carries one question fewer.
  if (failed) return null
  if (!row || !rendered) {
    return <p style={styles.loading}>Loading a question…</p>
  }

  /** Mark an answer: what was typed, or the option chosen. */
  function submit(answer: string = typed) {
    if (!row || !rendered || verdict || !answer.trim()) return
    const result = checkAnswer(
      answer.trim(),
      rendered.answer,
      row.answer_type as ScalarAnswerType,
      row.tolerance,
      // The RENDERED traps, so each one's answer is a value rather than a
      // template — the same thing the practice page passes.
      rendered.traps,
      row.requires_simplest ?? false,
      row.answer_template,
      row.answer_subjects ?? undefined,
      row.requires_fraction_form,
      roundingContext(row.skill_ids, rendered.answerRounded),
      rendered.givenFraction,
    )
    setVerdict({
      correct: result.correct,
      answer: rendered.answer,
      // The authored trap's own words where one matched — the reason to use a
      // bank question here at all.
      response: result.trap?.response ?? null,
      // What the practice page shows and this component used to throw away: a
      // right value in the wrong unit, an unrounded answer, a decimal where a
      // fraction was asked for. Null when the checker only said right or wrong.
      advice: checkerAdvice(result, rendered.answer),
      // Taken from THIS roll: "Try another" re-rolls the parameters, and an
      // explanation left over from the previous one would be worked through
      // with numbers that are no longer on screen.
      explanation: rendered.explanation,
    })
    onAnswered?.({
      questionId: row.id,
      correct: result.correct,
      misconception: result.trap?.misconception ?? null,
    })
  }

  const calculatorLabel = calculatorCardLabel(row.calculator, getQualification())

  return (
    <div style={styles.wrap}>
      {calculatorLabel && <p style={styles.calculator}>{calculatorLabel}</p>}
      <div style={styles.prompt} className="question-html" dangerouslySetInnerHTML={{ __html: rendered.question }} />

      {options && (
        // Chosen, not typed: the click is the answer, marked as the practice
        // page marks it. The one chosen stays highlighted, and the right one
        // turns green, once checked.
        <div style={styles.options}>
          {options.map(opt => {
            const right = !!verdict && opt === verdict.answer
            const chosen = picked === opt
            return (
              <button
                key={opt}
                disabled={!!verdict}
                onClick={() => { setPicked(opt); submit(opt) }}
                style={{
                  ...secondaryButton,
                  textAlign: 'left',
                  borderColor: right ? colors.successBorder : chosen ? colors.primary : undefined,
                  background: right ? colors.successLight : chosen ? colors.cardAlt : undefined,
                }}
                dangerouslySetInnerHTML={{ __html: opt }}
              />
            )
          })}
        </div>
      )}
      <div style={styles.row}>
        {!options && (
          <input
            type="text"
            value={typed}
            disabled={!!verdict}
            onChange={e => setTyped(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); submit() } }}
            placeholder="Your answer"
            aria-label="Your answer"
            style={styles.input}
          />
        )}
        {!verdict && !options && (
          <button style={{ ...primaryButton, width: 'auto' }} onClick={() => submit()}>
            Check
          </button>
        )}
        {verdict && allowAnother && (
          <button
            style={{ ...secondaryButton, width: 'auto' }}
            onClick={() => row && roll(row)}
          >
            Try another
          </button>
        )}
      </div>

      {verdict && (
        <div style={{
          ...styles.verdict,
          color: verdict.correct ? colors.successText : colors.warningText,
          background: verdict.correct ? colors.successLight : colors.warningLight,
          borderColor: verdict.correct ? colors.successBorder : colors.warningBorder,
        }}>
          {/* Advice opens with its own verdict ("Correct — but remember to
              round…"), so it replaces this lead rather than following it. */}
          {!verdict.advice && <strong>{verdict.correct ? 'Correct. ' : 'Not quite. '}</strong>}
          {/* As HTML, which is what a trap response is: every other surface
              showing one renders it that way — the practice page, the
              multi-part page and the admin preview. The straight-line check's
              x-intercept trap puts <strong>x</strong> mid-sentence to tell the
              two axes apart, and as plain text it reached the student with the
              tags showing. */}
          <span dangerouslySetInnerHTML={{ __html: verdict.advice ?? (verdict.correct
            ? 'That is the one.'
            // The trap's words when the wrong answer is one the author
            // anticipated. Otherwise the explanation below carries both the
            // answer and the reason, and stating the answer here as well put
            // the same number twice in three lines; only a question with no
            // explanation at all still needs it said outright.
            : verdict.response ?? (verdict.explanation ? '' : `The answer is ${verdict.answer}.`)) }} />
        </div>
      )}

      {/* The worked reason, which this component used to render and then
          throw away. Without it a wrong answer the author did not anticipate
          got "The answer is 36." and nothing else — a statement of the answer
          is not teaching, and the bank already holds the explanation.

          Below the verdict rather than inside it: the verdict says how you
          did, in the colour of that outcome, and the explanation says how the
          question works, which is the same either way. */}
      {verdict && verdict.explanation && (
        <div style={styles.explanation}>
          <p style={styles.explanationHead}>Why</p>
          <div className="question-html" dangerouslySetInnerHTML={{ __html: verdict.explanation }} />
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  wrap: { display: 'flex', flexDirection: 'column', gap: '10px' },
  explanation: {
    border: `1px solid ${colors.border}`,
    borderRadius: radius.sm,
    padding: '12px 14px',
    fontSize: font.base,
    lineHeight: 1.6,
    color: colors.textSecondary,
  },
  explanationHead: {
    fontSize: font.sm, fontWeight: '700', letterSpacing: '0.08em',
    textTransform: 'uppercase', color: colors.textHint, margin: '0 0 6px',
  },
  // Quiet, like the practice card's star line: a fact about the question, not an instruction.
  calculator: { fontSize: font.sm, color: colors.textHint, margin: 0 },
  prompt: { fontSize: font.base, color: colors.textPrimary, lineHeight: 1.5 },
  row: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
  options: { display: 'flex', flexDirection: 'column', gap: '8px' },
  input: {
    minWidth: '9rem', padding: '8px 10px', fontSize: font.base, fontFamily: 'inherit',
    border: `1px solid ${colors.primary}`, borderRadius: radius.sm,
    background: colors.card, color: colors.textPrimary,
  },
  verdict: {
    fontSize: font.base, padding: '11px 13px', borderRadius: radius.sm,
    border: '1px solid', lineHeight: 1.5,
  },
  loading: { fontSize: font.sm, color: colors.textHint, margin: 0 },
}
