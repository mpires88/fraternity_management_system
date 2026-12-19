import { describe, expect, it } from 'vitest'
import { OVERSIGHT_PERMISSIONS, type OversightPermission } from './oversight'
import { oversightViews, pickOversightView } from './oversight-views'

const perms = (...on: OversightPermission[]) =>
  Object.fromEntries(OVERSIGHT_PERMISSIONS.map((p) => [p, on.includes(p)])) as Record<
    OversightPermission,
    boolean
  >

describe('oversight views', () => {
  it('offers only the sections the relationship opens', () => {
    expect(oversightViews(perms()).map((v) => v.key)).toEqual([])
    expect(oversightViews(perms('can_view_leadership')).map((v) => v.key)).toEqual(['officers'])
    expect(
      oversightViews(perms('can_view_members', 'can_view_leadership', 'can_view_housing')).map(
        (v) => v.key
      )
    ).toEqual(['roster', 'officers', 'housing'])
  })

  it('counts the alumni-only list as a roster', () => {
    expect(oversightViews(perms('can_view_alumni')).map((v) => v.key)).toEqual(['roster'])
  })

  it('falls back to the first open section for a closed or unknown request', () => {
    const p = perms('can_view_leadership', 'can_view_housing')
    expect(pickOversightView(p, 'housing')).toBe('housing')
    expect(pickOversightView(p, 'roster')).toBe('officers')
    expect(pickOversightView(p, undefined)).toBe('officers')
    expect(pickOversightView(perms(), 'roster')).toBeNull()
  })
})
