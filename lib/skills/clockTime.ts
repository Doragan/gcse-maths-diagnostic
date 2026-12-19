import type { TypeClockAsk } from '../../data/investigations/types'
import type { TypedReply } from './typedExpression'

// ─────────────────────────────────────────────────────────────────────────────
// Marking what was typed at a solution's clock-time step: a time on the
// 24-hour clock, read as minutes past midnight (time calculations,
// 2026-12-19). Two coded Foundation parts take a clock time as their answer
// and need "time-format equivalence", so `9:05` and `09:05` are one answer.
//
// What a student might type, and what each one gets:
//   - a time, `22:15` or `9:05`: right, or a named wrong answer, or the move;
//   - a time with no hour of 100 minutes in it, `21:75` or `8:68`: named if
//     the step names it, and otherwise told the minutes stop at 59 — it is
//     maths, so it counts as a try;
//   - the right time on the 12-hour clock, `10:15 pm`: told to write it on the
//     24-hour clock, which is what the question asked for;
//   - a dot where the colon goes, `22.15`, or anything that is not a time:
//     told how to write a time, and NOT counted as a try. It is about how to
//     write it, not the maths.
// None of these may give the answer away.
// ─────────────────────────────────────────────────────────────────────────────

/** Minutes past midnight as the 24-hour clock writes it: 1335 → 22:15, 65 → 01:05. */
export function clockText(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** A time as typed: its hours and minutes as written, which may not be a real time. */
export type ClockRead =
  | { kind: 'time'; h: number; m: number; meridiem: 'am' | 'pm' | null }
  /** A dot where the colon goes: 22.15. */
  | { kind: 'dot' }
  | { kind: 'unreadable' }

/**
 * What was typed, read as a time: hours, a colon, then two figures of
 * minutes, with an am or pm after it if the student wrote one. The hours and
 * minutes are kept as written, so 8:68 reads as 8 and 68 rather than 09:08.
 */
export function readClock(raw: string): ClockRead {
  let s = raw.trim().toLowerCase().replace(/\s+/g, ' ')
  let meridiem: 'am' | 'pm' | null = null
  const suffix = /^(.*?)\s*([ap])\.?m\.?$/.exec(s)
  if (suffix) {
    s = suffix[1]
    meridiem = suffix[2] === 'a' ? 'am' : 'pm'
  }
  const time = /^(\d{1,2})\s?:\s?(\d{2})$/.exec(s)
  if (time) return { kind: 'time', h: Number(time[1]), m: Number(time[2]), meridiem }
  if (/^\d{1,2}\.\d{2}$/.test(s)) return { kind: 'dot' }
  return { kind: 'unreadable' }
}

/** Minutes past midnight for a real time on the 24-hour clock, or null for one that is not. */
export function minutesOf(read: ClockRead): number | null {
  if (read.kind !== 'time' || read.meridiem !== null) return null
  if (read.h > 23 || read.m > 59) return null
  return read.h * 60 + read.m
}

/** Minutes past midnight for a real time on the 12-hour clock: 10:15 pm → 1335. */
function twelveHour(read: ClockRead): number | null {
  if (read.kind !== 'time' || read.meridiem === null) return null
  if (read.h < 1 || read.h > 12 || read.m > 59) return null
  return (read.h % 12 + (read.meridiem === 'pm' ? 12 : 0)) * 60 + read.m
}

/** What the student typed, as a reply can say it back: no extra spaces. */
const said = (typed: string) => typed.trim().replace(/\s+/g, ' ')

/** Whether two reads are the same hours and minutes as written: 08:68 is 8:68. */
const sameAsWritten = (a: ClockRead, b: ClockRead) =>
  a.kind === 'time' && b.kind === 'time' && a.h === b.h && a.m === b.m && a.meridiem === b.meridiem

/** The reply to what was typed at a clock-time step. Empty input is the caller's to refuse. */
export function clockReply(ask: TypeClockAsk, move: string, typed: string): TypedReply {
  const read = readClock(typed)
  const answer = minutesOf(readClock(ask.answer))
  if (read.kind === 'dot') {
    return {
      right: false,
      why: `${said(typed)} has a dot where a clock time has a colon. Write the hours, a colon, then the minutes.`,
      misconception: '',
      counted: false,
    }
  }
  if (read.kind === 'unreadable') {
    return {
      right: false,
      why: `${said(typed)} is not a time on the clock. Write the hours, a colon, then the minutes.`,
      misconception: '',
      counted: false,
    }
  }
  const at = minutesOf(read)
  if (at !== null && at === answer) return { right: true, why: '', misconception: '', counted: true }
  const named = (ask.wrong ?? []).find(w => sameAsWritten(readClock(w.value), read))
  if (named) {
    // Opened with the time as the student typed it: 8:16 is answered "8:16 counts back…", not "08:16".
    const why = named.why.startsWith(`${named.value} `) ? `${said(typed)}${named.why.slice(named.value.length)}` : named.why
    return { right: false, why, misconception: named.misconception, counted: true }
  }
  if (read.meridiem !== null && read.h > 12 && read.m < 60) {
    // 22:15 pm says the same thing twice: read it as the 24-hour time it is.
    return clockReply(ask, move, `${read.h}:${String(read.m).padStart(2, '0')}`)
  }
  if (twelveHour(read) !== null && twelveHour(read) === answer) {
    return {
      right: false,
      why: `${said(typed)} is on the 12-hour clock. Write it on the 24-hour clock, with no am or pm.`,
      misconception: '',
      counted: true,
    }
  }
  if (read.m > 59) {
    return {
      right: false,
      why: `${said(typed)} has ${read.m} minutes, but an hour is only 60 minutes: the minutes on a clock go up to 59.`,
      misconception: '',
      counted: true,
    }
  }
  if (read.meridiem === null && read.h > 23) {
    return {
      right: false,
      why: `${said(typed)} is past midnight: the 24-hour clock goes from 00:00 to 23:59.`,
      misconception: '',
      counted: true,
    }
  }
  return { right: false, why: `${move}.`, misconception: '', counted: true }
}
