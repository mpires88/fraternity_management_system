import { describe, expect, it } from 'vitest'

import {
  type CoreRole,
  coreOfficeChecklist,
  coreRoleApplies,
  isCoreOffice,
  linkablePositions,
  positionSlug,
} from './core-offices'

const role = (slug: string, order: number, feature: string | null = null): CoreRole => ({
  id: `r-${slug}`,
  slug,
  default_name: slug,
  requires_feature: feature,
  display_order: order,
})
const roles = [
  role('house_manager', 80, 'house'),
  role('presiding_officer', 10),
  role('social_chair', 60, 'events'),
  role('treasurer', 40),
]
const pos = (id: string, system_role_id: string | null = null) => ({
  id,
  title: id,
  system_role_id,
})

describe('coreRoleApplies', () => {
  it('needs the feature to be switched on, not merely present', () => {
    expect(coreRoleApplies(roles[1], {})).toBe(true)
    expect(coreRoleApplies(roles[0], {})).toBe(false)
    expect(coreRoleApplies(roles[0], { house: false })).toBe(false)
    expect(coreRoleApplies(roles[0], { house: true })).toBe(true)
  })
})

describe('coreOfficeChecklist', () => {
  it('lists the offices that apply, in order, with the position that fills each', () => {
    const rows = coreOfficeChecklist(roles, [pos('commander', 'r-presiding_officer')], {
      events: true,
    })
    expect(rows.map((r) => [r.role.slug, r.position?.id ?? null])).toEqual([
      ['presiding_officer', 'commander'],
      ['treasurer', null],
      ['social_chair', null],
    ])
  })

  it('keeps an office that is set up even after its feature is switched off', () => {
    const rows = coreOfficeChecklist(roles, [pos('hm', 'r-house_manager')], { house: false })
    expect(rows.map((r) => r.role.slug)).toContain('house_manager')
  })
})

describe('linkablePositions / isCoreOffice', () => {
  it('offers only positions that are not already a core office', () => {
    const all = [pos('a', 'r-treasurer'), pos('b')]
    expect(linkablePositions(all).map((p) => p.id)).toEqual(['b'])
    expect(isCoreOffice(all[0], roles)).toBe(true)
    expect(isCoreOffice(all[1], roles)).toBe(false)
    expect(isCoreOffice(pos('c', 'r-chaplain'), roles)).toBe(false)
  })
})

describe('positionSlug', () => {
  it('makes a key from the title and avoids ones in use', () => {
    expect(positionSlug('Social Chair', [])).toBe('social_chair')
    expect(positionSlug('Social Chair!', ['social_chair'])).toBe('social_chair_2')
    expect(positionSlug('Social Chair', ['social_chair', 'social_chair_2'])).toBe('social_chair_3')
    expect(positionSlug('  ', [])).toBe('position')
  })
})
