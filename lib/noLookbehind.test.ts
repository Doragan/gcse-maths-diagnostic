import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

// Safari before 16.4 (iPhones on iOS 16.3 or older) cannot read a regex
// lookbehind. It is a syntax error, so the WHOLE file fails to load, not just
// the line: one in paramEngine.ts took every question down with it, and one in
// ladder.ts the interactive lessons (found 2026-12-28).
//
// Match the character before and put it back, or look it up in a replace
// callback, as those files do now.

/** Never sent to a browser: page descriptions built on the server, and a script's checks. */
const SERVER_ONLY = ['lib/seo/pageMetadata.ts', 'lib/questions/explanationQuality.ts']

const LOOKBEHIND = /\(\?<[=!]/

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const path = `${dir}/${e.name}`
    if (e.isDirectory()) return sources(path)
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [path] : []
  })
}

describe('code a phone loads', () => {
  it('has no regex lookbehind', () => {
    const root = join(__dirname, '..')
    const files = ['app', 'components', 'data', 'lib'].flatMap(d => sources(join(root, d)))
      .map(f => f.replace(/\\/g, '/'))
    expect(files.length).toBeGreaterThan(200)
    const found = files
      .filter(f => LOOKBEHIND.test(readFileSync(f, 'utf8')))
      .filter(f => !SERVER_ONLY.some(ok => f.endsWith(ok)))
    expect(found).toEqual([])
  })
  // Next compiles for Safari 16.4 and up by default, and its own code, on every
  // page, then holds a class static block that older iPhones cannot read either.
  it('is compiled for iPhones back to iOS 15.4', () => {
    const { browserslist } = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'))
    expect(browserslist).toContain('ios_saf 15.4')
  })
})
