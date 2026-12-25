import type { RenderedGrid } from '../questions/gridDraw'
import { gridGeometry } from '../questions/gridSvg'

/** As wide as a figure in the working is ever drawn, in px. */
export const FIGURE_WIDTH = 400
/** And as tall, for a fitted one: a bar chart at the full width would fill a laptop's screen. */
export const FIGURE_HEIGHT = 340
/** How far a narrow figure is blown up, before its labels are bigger than the words around it. */
const FIGURE_SCALE = 1.5

/** How wide to draw a figure in the working, in px: the full width, or for a `fitted` one less when it is tall or narrow. */
export function figureWidth(grid: RenderedGrid): number {
  if (!grid.fitted) return FIGURE_WIDTH
  const { W, H } = gridGeometry(grid.x, grid.y)
  return Math.round(Math.min(FIGURE_WIDTH, (FIGURE_HEIGHT * W) / H, FIGURE_SCALE * W))
}
