import { colors, font } from '../../lib/styles'

// The question number at the top of a marks column. It is a button because the
// skill used to be shown only on hover, which a phone or tablet cannot do.

type Question = { id: string | number; label: string; marks: number; skill: string }

export function QuestionHeading({ question, colour, selected, onSelect }: {
  question: Question
  colour: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`Question ${question.label}: show its skill`}
      style={{
        display: 'block', width: '100%', minWidth: 36, minHeight: 36, padding: '2px 4px',
        background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
      }}
    >
      <span style={{
        display: 'block', fontWeight: '700', fontSize: font.sm, color: colour,
        textDecoration: selected ? 'underline' : 'none',
      }}>{question.label}</span>
      <span style={{ display: 'block', fontSize: '9px', fontWeight: '500', color: colors.textHint }}>/{question.marks}</span>
    </button>
  )
}

/**
 * The skill only, never the question's `desc`: in many papers that holds our own
 * notes ("needs equivalence checker"), not something to show a teacher.
 *
 * The line above the grid: how to see a skill, then the skill once one is picked.
 */
export function QuestionSkillLine({ question }: { question: Question | undefined }) {
  return (
    <p aria-live="polite" style={{ fontSize: font.base, color: colors.textSecondary, margin: '0 0 12px', lineHeight: 1.5 }}>
      {question
        ? <><strong style={{ color: colors.textPrimary }}>{`Question ${question.label}:`}</strong>{` ${question.skill}`}</>
        : 'Tap or click a question number to see its skill.'}
    </p>
  )
}
