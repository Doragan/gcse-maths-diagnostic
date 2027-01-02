import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { analyticsCutoff } from './analyticsRetention'

describe('analytics retention', () => {
  it('never keeps a row longer than six calendar months', () => {
    for (let month = 0; month < 12; month++) {
      const now = Date.UTC(2027, month, 1)
      expect(Date.parse(analyticsCutoff(now))).toBeGreaterThanOrEqual(Date.UTC(2027, month - 6, 1))
    }
  })

  it('runs every day', () => {
    const { crons } = JSON.parse(readFileSync('vercel.json', 'utf8')) as { crons: { path: string; schedule: string }[] }
    expect(crons.find(c => c.path === '/api/cron/analytics-retention')?.schedule).toMatch(/^\d+ \d+ \* \* \*$/)
  })
})
