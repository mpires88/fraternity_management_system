import { describe, expect, it } from 'vitest'
import {
  requestHoursLabel,
  requestKindLabel,
  requestProblem,
  suggestedSection,
} from './agenda-requests'

describe('requestProblem', () => {
  it('needs a title', () => {
    expect(requestProblem('  ', '')).toBe('Say what you need the time for')
    expect(requestProblem('Parking', '')).toBeNull()
  })
  it('limits the lengths', () => {
    expect(requestProblem('x'.repeat(161), '')).toMatch(/160/)
    expect(requestProblem('x', 'y'.repeat(501))).toMatch(/500/)
  })
})

describe('requestHoursLabel', () => {
  it('reads as hours or days', () => {
    expect(requestHoursLabel(0)).toBe('Until the meeting starts')
    expect(requestHoursLabel(1)).toBe('1 hour before')
    expect(requestHoursLabel(12)).toBe('12 hours before')
    expect(requestHoursLabel(24)).toBe('24 hours before')
    expect(requestHoursLabel(72)).toBe('3 days before')
  })
})

describe('suggestedSection', () => {
  const sections = [
    { id: 'r', title: 'Roll call', kind: 'roll_call' as const },
    { id: 'o', title: 'Officer reports', kind: 'reports' as const },
    { id: 'n', title: 'New business', kind: 'general' as const },
    { id: 'a', title: 'Announcements', kind: 'general' as const },
  ]
  it('puts reports with the reports and the rest under new business', () => {
    expect(suggestedSection('report', sections)).toBe('o')
    expect(suggestedSection('motion', sections)).toBe('n')
    expect(suggestedSection('topic', sections)).toBe('n')
  })
  it('falls back to the last section that takes items', () => {
    expect(suggestedSection('motion', [sections[0], sections[3]])).toBe('a')
    expect(suggestedSection('motion', [sections[0]])).toBeNull()
  })
})

describe('requestKindLabel', () => {
  it('names each kind', () => {
    expect(['report', 'topic', 'motion'].map((k) => requestKindLabel(k as 'report'))).toEqual([
      'Report',
      'Discussion',
      'Motion',
    ])
  })
})
