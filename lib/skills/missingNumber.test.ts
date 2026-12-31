import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement, Fragment } from 'react'
import { prose } from '../../components/lesson/prose'

// A number still to find, □, is drawn as a box (components/lesson/prose.tsx):
// the character itself came out as a speck in the page's font (2026-12-31).

const html = (text: string) => renderToStaticMarkup(createElement(Fragment, null, prose(text)))

describe('a missing number in a line', () => {
  it('is a drawn box and never the character, wherever it falls', () => {
    for (const [text, boxes] of [['5, 15, 45, □, 405', 1], ['□ + 9 = 13', 1], ['9 + 13 = □', 1], ['□, 7, □, □, 16', 3]] as const) {
      const out = html(text)
      expect(out).not.toContain('□')
      expect(out.match(/aria-label="missing number"/g)).toHaveLength(boxes)
      // Nothing else on the line is lost.
      expect(out.replace(/<[^>]+>/g, '')).toBe(text.replaceAll('□', ''))
    }
  })

  it('keeps the comma after it on its line', () => {
    expect(html('45, □, 405')).toMatch(/aria-label="missing number"[^>]*><\/span>,<\/span> 405$/)
  })
})
