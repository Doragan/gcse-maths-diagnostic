import type { PaperQuestion } from './types'

/** What a teacher sees on hovering over a question: "description — skill", or just the skill. */
export function questionTooltip(q: Pick<PaperQuestion, 'desc' | 'skill'>): string {
  return [q.desc, q.skill].filter(Boolean).join(' — ')
}
