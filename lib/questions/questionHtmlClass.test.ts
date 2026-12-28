import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

// Authored question text can hold a table, and the page clips whatever is wider
// than the screen, so a wide one lost its last column on a phone. The
// `question-html` class (app/globals.css) makes the table scroll instead. It has
// to be on every element authored text is written into, which is easy to forget.

const AUTHORED = /rendered\.question|headerHtml|promptHtml|questionHtml|stemHtml|\.prompt\b|explanation/

function tsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return tsx(path)
    return e.name.endsWith('.tsx') ? [path] : []
  })
}

describe('authored question text', () => {
  it('is always written into an element whose tables can scroll', () => {
    const root = join(__dirname, '..', '..')
    let seen = 0
    const missing: string[] = []
    for (const file of [...tsx(join(root, 'app')), ...tsx(join(root, 'components'))]) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        const html = /dangerouslySetInnerHTML=\{\{ __html: (.*?) \}\}/.exec(line)
        if (!html || !AUTHORED.test(html[1])) return
        seen++
        if (!line.includes('className="question-html"')) missing.push(`${file}:${i + 1}`)
      })
    }
    expect(seen).toBeGreaterThan(20)
    expect(missing).toEqual([])
  })
})
