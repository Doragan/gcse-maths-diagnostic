import type { RenderedGrid, GridLabel } from '../questions/gridDraw'
import { barModelGrid, fitLabel, type BarPiece } from './investigationFigures'
import { areaModelGrid } from './areaModel'
import { sfText, sup } from './standardForm'

// ─────────────────────────────────────────────────────────────────────────────
// The standard form lesson's pictures. One idea in all three: the power is the
// SIZE of a piece, and the first number is HOW MANY pieces there are.
//
//   comparePieces  2 × 10⁵ as two long pieces over 9 × 10⁴ as nine short ones,
//                  to scale; then each long one cut into ten short ones.
//   addPieces      2 × 10⁴ + 6 × 10³ end to end in one bar; then the long
//                  pieces cut up, so every piece is the same size.
//   blocks         2 × 10⁴ by 3 × 10⁷ as 2 rows of 3 blocks, not to scale.
//
// Bars rather than a place-value strip: adding and comparing need two numbers
// on one picture, and a strip holds one (design, 2026-12-22).
// ─────────────────────────────────────────────────────────────────────────────

// Labels are a fixed size against the grid, so a narrow grid keeps their raised
// powers readable on a phone: at 12 across they came out under 8 pixels.
export const WIDTH = 8
const axis = (max: number) => ({ min: 0, max, step: 1, label: '' })
const round = (n: number) => +n.toFixed(4)

/** `n` equal pieces of length `size`, from `from`. */
const run = (n: number, size: number, from: number, piece: Omit<BarPiece, 'from' | 'to'>, every = 0): BarPiece[] =>
  Array.from({ length: n }, (_, i) => ({
    from: round(from + i * size),
    to: round(from + (i + 1) * size),
    ...piece,
    ...(every > 0 ? { appear: round(0.3 + i * every) } : {}),
  }))

const label = (x: number, y: number, text: string): GridLabel => ({ x: fitLabel(x, text, axis(WIDTH)), y, text })

/** Two numbers in standard form as pieces, one bar each: a × 10^p over b × 10^(p − 1), the long pieces `cut` or whole. */
export function comparePieces(a: number, p: number, b: number, cut: boolean): RenderedGrid {
  const small = WIDTH / (10 * a)
  const long = 10 * small
  return barModelGrid({
    x: axis(WIDTH),
    y: axis(6),
    bars: [
      {
        y: 3.5,
        height: 1.1,
        pieces: [
          ...run(a, long, 0, { fill: 'light' }),
          // Cut from left to right in about a second, so they are seen to be the same bar.
          ...(cut ? run(10 * a, small, 0, { fill: 'empty' }, 1 / (10 * a)) : []),
        ],
      },
      { y: 0.5, height: 1.1, pieces: run(b, small, 0, { fill: 'shaded' }) },
    ],
    labels: [
      label((a * long) / 2, 5, cut ? `${sfText(String(a), p)} = ${10 * a} pieces of 10${sup(p - 1)}` : sfText(String(a), p)),
      ...(cut ? [] : Array.from({ length: a }, (_, i) => label((i + 0.5) * long, 3.85, `10${sup(p)}`))),
      label((b * small) / 2, 2, `${sfText(String(b), p - 1)}: ${b} pieces of 10${sup(p - 1)}`),
    ],
  })
}

/** a × 10^p + b × 10^(p − 1) in one bar, the long pieces `cut` into ten each or whole. */
export function addPieces(a: number, p: number, b: number, cut: boolean): RenderedGrid {
  const small = WIDTH / (10 * a + b)
  const long = 10 * small
  const join = round(a * long)
  return barModelGrid({
    x: axis(WIDTH),
    y: axis(3),
    bars: [{
      y: 0.7,
      height: 1.1,
      pieces: [
        ...run(a, long, 0, { fill: 'light' }),
        ...(cut ? run(10 * a, small, 0, { fill: 'empty' }, 1 / (10 * a)) : []),
        ...run(b, small, join, { fill: 'shaded' }),
      ],
    }],
    labels: [
      label(join / 2, 2.2, cut ? `${10 * a} pieces of 10${sup(p - 1)}` : sfText(String(a), p)),
      ...(cut ? [] : Array.from({ length: a }, (_, i) => label((i + 0.5) * long, 1.05, `10${sup(p)}`))),
      label(join + (b * small) / 2, 2.2, cut ? `${b} more` : sfText(String(b), p - 1)),
    ],
  })
}

/** a × 10^p by b × 10^q as `a` rows of `b` blocks, each 10^p by 10^q. Not to scale, and the blocks left blank. */
export function blocks(a: number, p: number, b: number, q: number): RenderedGrid {
  return areaModelGrid({
    scale: 'schematic',
    cols: Array.from({ length: b }, () => ({ text: `10${sup(q)}`, size: 3 })),
    rows: Array.from({ length: a }, () => ({ text: `10${sup(p)}`, size: 2 })),
    regions: Array.from({ length: a }, () => Array.from({ length: b }, () => ({ hidden: true, fill: 'light' as const }))),
  })
}
