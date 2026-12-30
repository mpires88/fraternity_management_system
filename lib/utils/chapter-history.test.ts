import { describe, expect, it } from 'vitest'
import type { Award } from './awards'
import { buildHistory, historySummary, type PastOfficer } from './chapter-history'

const officer = (over: Partial<PastOfficer>): PastOfficer => ({
  assignment_id: 'x',
  term_ends_on: '2026-12-31',
  term_id: 'f26',
  term_name: 'Fall 2026',
  term_starts_on: '2026-09-01',
  position_id: 'p1',
  title: 'Commander',
  display_order: 1,
  person_id: 'a',
  full_name: 'Jordan Avery',
  is_acting: false,
  ...over,
})
const award = (over: Partial<Award>): Award => ({
  id: 'w',
  award_type_id: 't',
  name: 'Brother of the Year',
  source: 'chapter',
  person_id: 'a',
  person_name: 'Jordan Avery',
  year: 2026,
  note: null,
  ...over,
})

describe('buildHistory', () => {
  const out = buildHistory(
    [
      officer({}),
      officer({
        position_id: 'p2',
        title: 'Treasurer',
        display_order: 2,
        person_id: 'b',
        full_name: 'Liam Chen',
      }),
      officer({
        position_id: 'p2',
        title: 'Treasurer',
        display_order: 2,
        person_id: 'c',
        full_name: 'Abe Zed',
      }),
      officer({
        position_id: 'p2',
        title: 'Treasurer',
        display_order: 2,
        person_id: 'c',
        full_name: 'Abe Zed',
      }),
      officer({ term_id: 's26', term_name: 'Spring 2026', term_starts_on: '2026-02-01' }),
      officer({ term_id: 'f25', term_name: 'Fall 2025', term_starts_on: '2025-09-01' }),
    ],
    [award({}), award({ id: 'old', year: 2019 })]
  )
  it('lists years newest first, including a year with only awards', () => {
    expect(out.map((y) => y.year)).toEqual([2026, 2025, 2019])
    expect(out[2].terms).toEqual([])
    expect(out[2].awards).toHaveLength(1)
  })
  it('puts the later term of a year first', () => {
    expect(out[0].terms.map((t) => t.name)).toEqual(['Fall 2026', 'Spring 2026'])
  })
  it('keeps offices in the group order and lists each holder once, by name', () => {
    const fall = out[0].terms[0]
    expect(fall.offices.map((o) => o.title)).toEqual(['Commander', 'Treasurer'])
    expect(fall.offices[1].holders.map((h) => h.full_name)).toEqual(['Abe Zed', 'Liam Chen'])
  })
  it('sums it up', () => {
    expect(historySummary(out)).toBe('2019 to 2026 · 3 terms of officers · 2 awards')
    expect(historySummary([])).toBe('')
  })
})
