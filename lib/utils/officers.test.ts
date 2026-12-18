import { describe, expect, it } from 'vitest'
import { buildOfficerSections, countOfficers, type OfficerHolder } from './officers'

const pos = (id: string, title: string, type: string | null, display_order: number | null) => ({
  id,
  title,
  type,
  display_order,
})
const holder = (position_id: string, full_name: string, is_acting = false): OfficerHolder => ({
  position_id,
  person_id: full_name,
  full_name,
  profile_photo: null,
  email: null,
  is_acting,
})

describe('buildOfficerSections', () => {
  const positions = [
    pos('rush', 'Rush Chair', 'committee', 1),
    pos('tr', 'Treasurer', 'exec', 2),
    pos('pres', 'President', 'exec', 1),
    pos('hm', 'House Manager', 'house', 1),
    pos('misc', 'Historian', null, null),
  ]

  it('puts leadership first and orders positions within a type', () => {
    const s = buildOfficerSections(positions, [])
    expect(s.map((x) => x.type)).toEqual(['exec', 'house', 'committee', 'other'])
    expect(s[0].rows.map((r) => r.position.title)).toEqual(['President', 'Treasurer'])
  })

  it('keeps a vacant position and lists co-holders, acting last', () => {
    const s = buildOfficerSections(positions, [
      holder('rush', 'Zed'),
      holder('rush', 'Abe'),
      holder('rush', 'Aaron', true),
      holder('gone', 'Nobody'),
    ])
    const rush = s.find((x) => x.type === 'committee')!.rows[0]
    expect(rush.holders.map((h) => h.full_name)).toEqual(['Abe', 'Zed', 'Aaron'])
    expect(s[0].rows[0].holders).toEqual([])
    expect(countOfficers(s)).toEqual({ filled: 1, vacant: 4 })
  })

  it('sorts a type it does not know before "other"', () => {
    const s = buildOfficerSections([pos('a', 'A', null, 1), pos('b', 'B', 'advisory', 1)], [])
    expect(s.map((x) => x.type)).toEqual(['advisory', 'other'])
  })
})

describe('outgoing officers (handover period)', () => {
  const outgoing = (position_id: string, name: string): OfficerHolder => ({
    ...holder(position_id, name),
    outgoing_until: '2027-01-15',
  })

  it('lists the outgoing officer after the current and acting holders', () => {
    const s = buildOfficerSections(
      [pos('t', 'Treasurer', 'exec', 1)],
      [outgoing('t', 'Aaron Old'), holder('t', 'Zed Acting', true), holder('t', 'Mia New')]
    )
    expect(s[0].rows[0].holders.map((h) => h.full_name)).toEqual([
      'Mia New',
      'Zed Acting',
      'Aaron Old',
    ])
  })

  it('does not count a position held only by an outgoing officer as filled', () => {
    const s = buildOfficerSections(
      [pos('t', 'Treasurer', 'exec', 1), pos('h', 'House Manager', 'exec', 2)],
      [outgoing('t', 'Aaron Old'), outgoing('h', 'Ben Old'), holder('h', 'Cal New')]
    )
    expect(countOfficers(s)).toEqual({ filled: 1, vacant: 1 })
  })
})
