import { describe, it, expect } from 'vitest'
import type { DrawBarAsk, Investigation } from '../../data/investigations/types'
import { barChart, barToDraw } from './chartFigures'
import { drawReply } from './barDrawing'
import { sectionForQuestion } from './investigation'

// A bar drawn at a solution's step (simple charts, 2026-12-23): marked by
// checkGridDraw, with nothing drawn never counted as a try.

const chart = barChart({
  scale: { unit: 5, every: 2 }, counts: 'Visitors',
  bars: [{ name: 'Mon', squares: 4 }, { name: 'Tue', squares: null }],
})
const ask: DrawBarAsk = {
  kind: 'draw', prompt: 'Draw it', grid: barToDraw(chart, 1, 30),
  wrong: [{ value: 15, why: '15 is what one wrong scale gives.', misconception: 'misread_the_scale' }],
}
const at = (y: number, x = 2) => drawReply(ask, 'The move', [{ x, y }])

describe('a bar drawn on a chart', () => {
  it('is right at its height, in its own column', () => {
    expect(at(30)).toEqual({ right: true, why: '', misconception: '', counted: true })
    expect(at(30, 1).right).toBe(false)
  })

  it('is wrong 1 square out either way, and says where its top is', () => {
    for (const y of [25, 35]) {
      expect(at(y)).toEqual({ right: false, why: `${y} is where the top of your bar is. The move.`, misconception: '', counted: true })
    }
  })

  it('gets a named wrong height\'s own words and tag', () => {
    expect(at(15)).toEqual({ right: false, why: '15 is what one wrong scale gives.', misconception: 'misread_the_scale', counted: true })
  })

  it('is not a try with nothing drawn, or with no height to see', () => {
    for (const r of [drawReply(ask, 'The move', []), at(0)]) {
      expect(r).toMatchObject({ right: false, counted: false, misconception: '' })
      expect(r.why).toMatch(/^There is no bar yet\./)
    }
  })

  it('counts what its wrong heights are tagged with as taught by its section', () => {
    // An investigation could have a drawing step too: a trap with that tag is sent to the section holding it.
    const section = (title: string, steps: object[]) => ({ title, blocks: [{ kind: 'solve', label: 'l', intro: 'i', start: 's', steps }] })
    const inv = {
      parameters: { values: { a: [1] } },
      build: () => [section('First', [{ move: 'm', line: 'l' }]), section('Second', [{ move: 'm', line: 'l', ask }])],
    } as unknown as Investigation
    expect(sectionForQuestion(inv, 'none', 'misread_the_scale')).toBe(1)
    expect(sectionForQuestion(inv, 'none', 'stopped_at_an_intermediate')).toBeNull()
  })
})
