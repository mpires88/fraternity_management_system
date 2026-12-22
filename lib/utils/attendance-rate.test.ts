import { describe, expect, it } from 'vitest'
import {
  eventsNeeded,
  rateCountsLine,
  rateOnTrack,
  rateProgressLine,
  rateRuleLabel,
} from './attendance-rate'

const c = (counted: number, attended: number, excused = 0) => ({
  counted,
  attended,
  excused,
  percent: counted === 0 ? 100 : Math.floor((100 * attended) / counted),
})

describe('rateRuleLabel', () => {
  it('names the category, or all events', () => {
    expect(rateRuleLabel(75, 'Chapter meeting')).toBe('At least 75% of Chapter meeting events')
    expect(rateRuleLabel(50, null)).toBe('At least 50% of events where attendance is taken')
  })
})

describe('rate lines', () => {
  it('shows the rate against the mark', () => {
    expect(rateProgressLine(82, 75)).toBe('82% so far · you need 75%')
  })
  it('shows the count behind it', () => {
    expect(rateCountsLine(c(9, 7))).toBe('7 of 9 events · 77%')
    expect(rateCountsLine(c(1, 1))).toBe('1 of 1 event · 100%')
    expect(rateCountsLine(c(3, 2, 1))).toBe('2 of 3 events · 66% · 1 excused')
    expect(rateCountsLine(c(0, 0))).toBe('No events counted yet')
    expect(rateCountsLine(c(0, 0, 2))).toBe('No events counted yet · 2 excused')
  })
  it('knows who is at the mark', () => {
    expect(rateOnTrack(75, 75)).toBe(true)
    expect(rateOnTrack(74, 75)).toBe(false)
  })
})

describe('eventsNeeded', () => {
  it('is zero at or above the mark', () => {
    expect(eventsNeeded(c(4, 3), 75)).toBe(0)
    expect(eventsNeeded(c(0, 0), 75)).toBe(0)
  })
  it('counts the events still needed', () => {
    // 2 of 4 → 3/5 = 60, 4/6 = 66, 5/7 = 71, 6/8 = 75
    expect(eventsNeeded(c(4, 2), 75)).toBe(4)
  })
  it('gives up past the limit', () => {
    expect(eventsNeeded(c(40, 0), 100, 10)).toBeNull()
  })
})
