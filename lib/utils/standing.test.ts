import { describe, expect, it } from 'vitest'
import { buildStanding, standingState, standingSummary } from './standing'

const today = '2026-12-24'

describe('standingState', () => {
  it('reads finished, excused and waiting from the status', () => {
    expect(standingState({ status: 'complete', due_at: null }, '2026-12-31', today)).toBe(
      'finished'
    )
    expect(standingState({ status: 'waived', due_at: null }, '2026-12-31', today)).toBe('excused')
    expect(standingState({ status: 'submitted', due_at: null }, '2026-05-31', today)).toBe(
      'waiting'
    )
  })
  it('is in progress until the due date, then not finished', () => {
    expect(standingState({ status: 'pending', due_at: '2026-12-24T23:00:00Z' }, 'x', today)).toBe(
      'open'
    )
    expect(standingState({ status: 'pending', due_at: '2026-12-01T12:00:00Z' }, 'x', today)).toBe(
      'unfinished'
    )
  })
  it('uses the end of the term when there is no due date', () => {
    expect(standingState({ status: 'pending', due_at: null }, '2026-12-31', today)).toBe('open')
    expect(standingState({ status: 'pending', due_at: null }, '2026-05-31', today)).toBe(
      'unfinished'
    )
  })
})

describe('buildStanding', () => {
  const terms = [
    { id: 't1', name: 'Spring 2026', starts_on: '2026-02-01', ends_on: '2026-05-31' },
    { id: 't2', name: 'Fall 2026', starts_on: '2026-09-01', ends_on: '2026-12-31' },
    { id: 't3', name: 'Fall 2025', starts_on: '2025-09-01', ends_on: '2025-12-31' },
  ]
  const a = (id: string, term_id: string, status: string, title = id) => ({
    id,
    term_id,
    title,
    due_at: null,
    status,
    note: null,
  })
  const out = buildStanding(
    terms,
    [a('1', 't1', 'complete', 'Dues'), a('2', 't1', 'pending', 'Service'), a('3', 't2', 'pending')],
    [],
    today
  )
  it('lists the newest term first and leaves out empty terms', () => {
    expect(out.map((t) => t.name)).toEqual(['Fall 2026', 'Spring 2026'])
    expect(out[0].current).toBe(true)
    expect(out[1].current).toBe(false)
  })
  it('puts what was not finished first and counts each state', () => {
    expect(out[1].items.map((i) => i.title)).toEqual(['Service', 'Dues'])
    expect(out[1].counts).toMatchObject({ finished: 1, unfinished: 1 })
    expect(standingSummary(out[1].counts)).toBe('1 finished · 1 not finished')
  })
})
