import { describe, expect, it } from 'vitest'
import { findNameClash, isBoard, memberSummary, subgroupNameKey, subgroupSlug } from './subgroups'

const list = [
  { id: 'a', name: 'Social Committee', archived_at: null },
  { id: 'b', name: 'Honor Board', archived_at: '2026-01-01T00:00:00Z' },
]

describe('subgroup names', () => {
  it('compares the way the database does', () => {
    expect(subgroupNameKey('  Social COMMITTEE ')).toBe('social committee')
  })

  it('finds an active or an archived subgroup with the same name', () => {
    expect(findNameClash(' social committee', list)?.kind).toBe('active')
    expect(findNameClash('HONOR BOARD', list)).toEqual({ kind: 'archived', subgroup: list[1] })
    expect(findNameClash('Service Committee', list)).toBeNull()
  })

  it('does not clash with itself when renaming', () => {
    expect(findNameClash('Social committee', list, 'a')).toBeNull()
    expect(findNameClash('Honor Board', list, 'a')?.kind).toBe('archived')
  })
})

describe('subgroupSlug', () => {
  it('makes a web-address name and avoids the ones taken', () => {
    expect(subgroupSlug('Social Committee', [])).toBe('social_committee')
    expect(subgroupSlug('Social Committee!', ['social_committee'])).toBe('social_committee_2')
    expect(subgroupSlug('Social Committee', ['social_committee', 'social_committee_2'])).toBe(
      'social_committee_3'
    )
    expect(subgroupSlug('!!!', [])).toBe('subgroup')
  })
})

describe('memberSummary', () => {
  const members = [
    { person_id: '1', is_voting: true, via_position: true },
    { person_id: '2', is_voting: false, via_position: false },
  ]

  it('counts voting members for a board only', () => {
    expect(isBoard('exec_board')).toBe(true)
    expect(isBoard('committee')).toBe(false)
    expect(memberSummary(members, true)).toBe('2 members, 1 voting')
    expect(memberSummary(members, false)).toBe('2 members')
    expect(memberSummary([members[0]], false)).toBe('1 member')
    expect(memberSummary([], true)).toBe('0 members')
  })
})
