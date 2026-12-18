import { describe, it, expect } from 'vitest'
import { isValidElement, type ReactNode } from 'react'
import { algebraLetters, prose } from '../../components/lesson/prose'

// ─────────────────────────────────────────────────────────────────────────────
// The letters of algebra in italic (components/lesson/prose.tsx): on a page
// that names its letters, a run made wholly of them is set apart from words,
// so x can't be taken for × (review, 2026-12-18).
// ─────────────────────────────────────────────────────────────────────────────

/** The pieces, with each letter run written as [run], and markup other than letters left out. */
function read(nodes: ReactNode): string {
  if (typeof nodes === 'string') return nodes
  if (Array.isArray(nodes)) return nodes.map(read).join('')
  if (isValidElement<{ children?: ReactNode }>(nodes)) {
    const inner = read(nodes.props.children)
    return nodes.type === 'var' ? `[${inner}]` : inner
  }
  return ''
}

describe('algebra letters', () => {
  it('sets each run of the page\'s letters apart, and nothing inside a word', () => {
    expect(read(algebraLetters('2x × 5x = 2 × 5 × x × x', 'pqxy', 0))).toBe('2[x] × 5[x] = 2 × 5 × [x] × [x]')
    expect(read(algebraLetters('3p × 4q = 12pq, and 12qp is the same', 'pqxy', 0)))
      .toBe('3[p] × 4[q] = 12[pq], and 12[qp] is the same')
    expect(read(algebraLetters('5 x\'s and 3x² next to the expression', 'pqxy', 0)))
      .toBe('5 [x]\'s and 3[x]² next to the expression')
    // A run with another letter in it is a word, or not this page's algebra.
    expect(read(algebraLetters('Simplify 3ab, then xyz and px', 'pqxy', 0))).toBe('Simplify 3ab, then xyz and [px]')
  })

  it('changes nothing on a page that names no letters', () => {
    expect(prose('2x × 5x')).toBe('2x × 5x')
    expect(algebraLetters('2x × 5x', undefined, 0)).toEqual(['2x × 5x'])
  })

  it('keeps the other markup, and sets the letters around it and in a power\'s base', () => {
    expect(read(prose('*like terms* such as 3x and 5x', 'x'))).toBe('like terms such as 3[x] and 5[x]')
    expect(read(prose('x^{½} is a root of x', 'x'))).toBe('[x]½ is a root of [x]')
    // A text with no letters in it comes back as the text.
    expect(prose('2 × 5 = 10', 'pqxy')).toBe('2 × 5 = 10')
  })
})
