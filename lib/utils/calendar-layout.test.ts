import { describe, expect, it } from 'vitest'
import {
  eventBounds,
  formatHour,
  HOUR_PX,
  hourLabel,
  hourRange,
  layoutColumn,
  MIN_EVENT_PX,
  monthCells,
  sameDay,
  startOfWeek,
  stepAnchor,
} from './calendar-layout'

// Local-time ISO-ish strings (no Z) so the tests are timezone-independent
const ev = (id: string, starts: string, ends: string | null = null) => ({
  id,
  starts_at: starts,
  ends_at: ends,
})

describe('startOfWeek / sameDay', () => {
  it('returns the Sunday at midnight', () => {
    const s = startOfWeek(new Date(2026, 11, 17, 15, 30)) // Thu Dec 17
    expect(s).toEqual(new Date(2026, 11, 13))
  })
  it('compares calendar days, not instants', () => {
    expect(sameDay(new Date(2026, 0, 1, 1), new Date(2026, 0, 1, 23))).toBe(true)
    expect(sameDay(new Date(2026, 0, 1), new Date(2026, 0, 2))).toBe(false)
  })
})

describe('eventBounds', () => {
  it('defaults a missing end to one hour', () => {
    const { start, end } = eventBounds(ev('a', '2026-12-15T19:00:00'))
    expect(end.getTime() - start.getTime()).toBe(60 * 60000)
  })
})

describe('hourRange', () => {
  it('keeps the configured window when events fit', () => {
    expect(hourRange([ev('a', '2026-12-15T19:00:00')], [8, 24])).toEqual([8, 24])
  })
  it('widens to an early event and rounds a partial end hour up', () => {
    expect(hourRange([ev('a', '2026-12-15T06:00:00', '2026-12-15T07:30:00')], [8, 20])).toEqual([
      6, 20,
    ])
    expect(hourRange([ev('a', '2026-12-15T19:00:00', '2026-12-15T21:15:00')], [8, 20])).toEqual([
      8, 22,
    ])
  })
  it('clamps an event that crosses midnight to 24', () => {
    expect(hourRange([ev('a', '2026-12-15T22:00:00', '2026-12-16T01:00:00')], [8, 20])).toEqual([
      8, 24,
    ])
  })
})

describe('hour labels', () => {
  it('formats gutter and picker hours', () => {
    expect([0, 9, 12, 15].map(formatHour)).toEqual(['12 AM', '9 AM', '12 PM', '3 PM'])
    expect([0, 12, 13, 24].map(hourLabel)).toEqual(['12 AM', '12 PM', '1 PM', '12 AM'])
  })
})

describe('layoutColumn', () => {
  it('positions by time and floors short events', () => {
    const [laid] = layoutColumn([ev('a', '2026-12-15T10:00:00', '2026-12-15T10:05:00')], 8)
    expect(laid.topPx).toBe(2 * HOUR_PX)
    expect(laid.heightPx).toBe(MIN_EVENT_PX)
    expect([laid.lane, laid.cols]).toEqual([0, 1])
  })
  it('puts overlapping events in side-by-side lanes and reuses a freed lane', () => {
    const laid = layoutColumn(
      [
        ev('a', '2026-12-15T10:00:00', '2026-12-15T12:00:00'),
        ev('b', '2026-12-15T11:00:00', '2026-12-15T11:30:00'),
        ev('c', '2026-12-15T11:30:00', '2026-12-15T12:00:00'),
      ],
      8
    )
    const byId = Object.fromEntries(laid.map((l) => [l.event.id, [l.lane, l.cols]]))
    expect(byId).toEqual({ a: [0, 2], b: [1, 2], c: [1, 2] })
  })
  it('starts a new cluster once earlier events have ended', () => {
    const laid = layoutColumn(
      [
        ev('a', '2026-12-15T10:00:00', '2026-12-15T11:00:00'),
        ev('b', '2026-12-15T11:00:00', '2026-12-15T12:00:00'),
      ],
      8
    )
    expect(laid.map((l) => l.cols)).toEqual([1, 1])
  })
})

describe('monthCells / stepAnchor', () => {
  it('pads December 2026 (starts Tue, 31 days) to whole weeks', () => {
    const cells = monthCells(2026, 11)
    expect(cells.slice(0, 3)).toEqual([null, null, 1])
    expect(cells.length % 7).toBe(0)
    expect(cells.filter((c) => c !== null)).toHaveLength(31)
  })
  it('steps by month, week, and day', () => {
    const d = new Date(2026, 11, 15)
    expect(stepAnchor(d, 'month', 1)).toEqual(new Date(2027, 0, 1))
    expect(stepAnchor(d, 'week', -1)).toEqual(new Date(2026, 11, 8))
    expect(stepAnchor(d, 'day', 1)).toEqual(new Date(2026, 11, 16))
  })
})
