import type { DrawBarAsk } from '../../data/investigations/types'
import { checkGridDraw, type GridPoint } from '../questions/gridDraw'
import type { TypedReply } from './typedExpression'
import { fmt } from './machine'

// ─────────────────────────────────────────────────────────────────────────────
// Marking a bar drawn on a chart at a solution's 'draw' step (simple charts,
// 2026-12-23).
//
// The drawing is marked by checkGridDraw, as a grid_draw question is, and the
// step's named wrong heights go to it as its traps, so the page and practice
// agree on what is right. This only turns the result into the step's reply.
// ─────────────────────────────────────────────────────────────────────────────

/** The height the bar should have. */
export const barHeight = (ask: DrawBarAsk): number => ask.grid.elements[0].y

/** The reply to a drawing. Nothing drawn, or a bar with no height to see, is said so and is not a try. */
export function drawReply(ask: DrawBarAsk, move: string, drawn: readonly GridPoint[]): TypedReply {
  const { grid } = ask
  const bar = drawn[0]
  if (!bar || bar.y <= grid.y.min) {
    return {
      right: false,
      why: 'There is no bar yet. Tap between the dashed lines, at the height where the top of the bar goes, then check it.',
      misconception: '',
      counted: false,
    }
  }
  const wrong = ask.wrong ?? []
  const r = checkGridDraw([...drawn], grid.elements, 'bars', grid.tolerance, { xStep: grid.x.step, yStep: grid.y.step },
    wrong.map(w => ({ elements: [{ x: grid.elements[0].x, y: w.value }], response: w.why })))
  if (r.correct) return { right: true, why: '', misconception: '', counted: true }
  const named = r.trap && wrong.find(w => w.why === r.trap!.response)
  if (named) return { right: false, why: named.why, misconception: named.misconception, counted: true }
  return { right: false, why: `${fmt(bar.y)} is where the top of your bar is. ${move}.`, misconception: '', counted: true }
}
