import { describe, expect, it } from 'vitest'
import {
  buildNavigation,
  isNavActive,
  isRushPeriod,
  navHref,
  parseRushPeriod,
  withRushPeriod,
} from './navigation'

const ALL_ON = {
  events: true,
  recruitment: true,
  members: true,
  subgroups: true,
  house: true,
  budget: true,
  issues: true,
}
const nav = (over: Partial<Parameters<typeof buildNavigation>[0]> = {}) =>
  buildNavigation({
    features: ALL_ON,
    isAdmin: false,
    isPlatformAdmin: false,
    rushActive: false,
    ...over,
  })
const keys = (items: { key: string }[]) => items.map((i) => i.key)

describe('buildNavigation', () => {
  it('hides switched-off modules instead of locking them', () => {
    const n = nav({ features: { members: true } })
    const all = keys(n.sections.flatMap((s) => s.items))
    expect(all).toEqual(['home', 'requirements', 'polls', 'documents', 'members', 'officers'])
    expect(n.sections.map((s) => s.label)).toEqual(['Overview', 'Chapter', 'Members'])
  })

  it('treats missing features as off', () => {
    expect(keys(nav({ features: null }).sections.flatMap((s) => s.items))).toEqual([
      'home',
      'requirements',
      'polls',
      'documents',
    ])
  })

  it('gates budget and reimbursements on the same flag', () => {
    const all = keys(nav({ features: { budget: true } }).sections.flatMap((s) => s.items))
    expect(all).toContain('budget')
    expect(all).toContain('reimbursements')
  })

  it('shows Settings only to admins and Platform Admin only to platform admins', () => {
    expect(keys(nav().sections.flatMap((s) => s.items))).not.toContain('admin')
    const admin = keys(
      nav({ isAdmin: true, isPlatformAdmin: true }).sections.flatMap((s) => s.items)
    )
    expect(admin).toContain('admin')
    expect(admin).toContain('platform-admin')
  })

  it('puts Home, Checklist and House on the bottom bar', () => {
    const n = nav()
    expect(n.bottom.map((i) => i.label)).toEqual(['Home', 'Checklist', 'House'])
    expect(keys(n.more)).toEqual([
      'events',
      'recruitment',
      'polls',
      'documents',
      'members',
      'officers',
      'subgroups',
      'budget',
      'reimbursements',
      'issues',
    ])
  })

  it('adds Rush to the bottom bar during the rush period, using the group’s word for it', () => {
    const n = nav({ rushActive: true, recruitmentLabel: 'Rush' })
    expect(n.bottom.map((i) => i.label)).toEqual(['Home', 'Checklist', 'Rush', 'House'])
    expect(keys(n.more)).not.toContain('recruitment')
  })

  it('does not show Rush when recruitment is switched off, even in the rush period', () => {
    const n = nav({ rushActive: true, features: { house: true } })
    expect(keys(n.bottom)).toEqual(['home', 'requirements', 'housing'])
  })

  it('drops House from the bar when housing is off', () => {
    expect(keys(nav({ features: {} }).bottom)).toEqual(['home', 'requirements'])
  })
})

describe('navHref / isNavActive', () => {
  const base = '/sn/et/chapter'
  it('prefixes group pages and leaves platform admin absolute', () => {
    expect(navHref({ key: 'home', label: 'Home', path: '/dashboard' }, base)).toBe(
      '/sn/et/chapter/dashboard'
    )
    expect(
      navHref({ key: 'platform-admin', label: 'P', path: '/platform-admin', absolute: true }, base)
    ).toBe('/platform-admin')
  })

  it('matches the page and its children but not a sibling with the same prefix', () => {
    const item = { key: 'members' as const, label: 'Roster', path: '/members' }
    expect(isNavActive(item, base, '/sn/et/chapter/members')).toBe(true)
    expect(isNavActive(item, base, '/sn/et/chapter/members/123')).toBe(true)
    expect(isNavActive(item, base, '/sn/et/chapter/members-archive')).toBe(false)
    expect(isNavActive(item, base, null)).toBe(false)
  })
})

describe('rush period', () => {
  const settings = { recruitment: { rush_starts_on: '2027-09-03', rush_ends_on: '2027-09-12' } }

  it('is active from the first day through the last day', () => {
    expect(isRushPeriod(settings, '2027-09-02')).toBe(false)
    expect(isRushPeriod(settings, '2027-09-03')).toBe(true)
    expect(isRushPeriod(settings, '2027-09-12')).toBe(true)
    expect(isRushPeriod(settings, '2027-09-13')).toBe(false)
  })

  it('is off when unset or malformed', () => {
    expect(isRushPeriod(null, '2027-09-05')).toBe(false)
    expect(isRushPeriod({}, '2027-09-05')).toBe(false)
    expect(
      parseRushPeriod({ recruitment: { rush_starts_on: '9/3/2027', rush_ends_on: 'x' } })
    ).toBeNull()
    expect(
      parseRushPeriod({ recruitment: { rush_starts_on: '2027-09-12', rush_ends_on: '2027-09-03' } })
    ).toBeNull()
    expect(parseRushPeriod({ recruitment: 'yes' })).toBeNull()
  })

  it('sets and clears the dates without touching other settings', () => {
    const base = { terminology: { a: 'b' }, recruitment: { other: 1 } }
    const set = withRushPeriod(base, { starts_on: '2027-09-03', ends_on: '2027-09-12' })
    expect(set).toEqual({
      terminology: { a: 'b' },
      recruitment: { other: 1, rush_starts_on: '2027-09-03', rush_ends_on: '2027-09-12' },
    })
    expect(withRushPeriod(set, null)).toEqual(base)
    expect(withRushPeriod(settings, null)).toEqual({})
    expect(base).toEqual({ terminology: { a: 'b' }, recruitment: { other: 1 } })
  })
})

describe('oversight entry', () => {
  const all = (over: Parameters<typeof nav>[0]) => keys(nav(over).sections.flatMap((s) => s.items))

  it('appears only for people who may see an overseen group', () => {
    expect(all({})).not.toContain('oversight')
    expect(all({ canSeeOversight: false })).not.toContain('oversight')
    expect(all({ canSeeOversight: true })).toContain('oversight')
  })

  it('does not depend on any module being switched on', () => {
    expect(all({ features: {}, canSeeOversight: true })).toEqual([
      'home',
      'requirements',
      'polls',
      'documents',
      'oversight',
    ])
  })
})
