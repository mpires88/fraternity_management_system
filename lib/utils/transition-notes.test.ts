import { describe, expect, it } from 'vitest'
import { notesByOffice, type TransitionNote } from './transition-notes'

const note = (over: Partial<TransitionNote>): TransitionNote => ({
  id: 'n',
  position_id: 'p1',
  term_id: 't1',
  term_name: 'Spring 2026',
  term_starts_on: '2026-02-01',
  body: 'x',
  updated_at: '2026-05-01T00:00:00Z',
  updated_by_name: null,
  ...over,
})

describe('notesByOffice', () => {
  const offices = [
    { position_id: 'p2', title: 'Recorder', writable_term_id: null, writable_term_name: null },
    {
      position_id: 'p1',
      title: 'Treasurer',
      writable_term_id: 't3',
      writable_term_name: 'Fall 2026',
    },
  ]
  const out = notesByOffice(offices, [
    note({ id: 'a', term_id: 't1', term_starts_on: '2025-09-01' }),
    note({ id: 'b', term_id: 't2', term_starts_on: '2026-02-01' }),
    note({ id: 'c', term_id: 't3', term_starts_on: '2026-09-01' }),
    note({ id: 'd', position_id: 'p2' }),
  ])
  it('puts the office the viewer can write for first', () => {
    expect(out.map((o) => o.title)).toEqual(['Treasurer', 'Recorder'])
  })
  it('separates the note being written from the history, newest first', () => {
    expect(out[0].draft?.id).toBe('c')
    expect(out[0].history.map((n) => n.id)).toEqual(['b', 'a'])
  })
  it('gives a read-only office its notes as history', () => {
    expect(out[1].draft).toBeNull()
    expect(out[1].history.map((n) => n.id)).toEqual(['d'])
  })
})
