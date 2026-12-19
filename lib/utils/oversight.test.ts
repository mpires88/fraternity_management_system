import { describe, expect, it } from 'vitest'
import {
  canViewOversight,
  effectiveOversightPermissions,
  hasOversightPermission,
  oversightAudience,
  setOversightAudience,
  setOversightPermission,
} from './oversight'

const OVERSEES = {
  can_view_members: true,
  can_view_alumni: true,
  can_view_leadership: true,
  can_view_housing: true,
  can_view_documents: true,
  can_view_financials: true,
  can_view_events: true,
  can_view_roster_count: true,
  can_view_requirements: true,
}
const SUPPORTS = {
  can_view_members: false,
  can_view_alumni: true,
  can_view_leadership: true,
  can_view_housing: false,
  can_view_requirements: false,
}
const rel = (typePermissions: unknown, settings: unknown = {}, status = 'active') => ({
  status,
  typePermissions,
  settings,
})

describe('hasOversightPermission', () => {
  it('grants what the relationship type allows', () => {
    expect(hasOversightPermission(rel(OVERSEES), 'can_view_members')).toBe(true)
    expect(hasOversightPermission(rel(SUPPORTS), 'can_view_members')).toBe(false)
    expect(hasOversightPermission(rel(SUPPORTS), 'can_view_alumni')).toBe(true)
  })

  it('grants nothing unless the relationship is active', () => {
    expect(hasOversightPermission(rel(OVERSEES, {}, 'pending'), 'can_view_members')).toBe(false)
    expect(hasOversightPermission(rel(OVERSEES, {}, 'rejected'), 'can_view_members')).toBe(false)
  })

  it('keeps requirement progress off until it is switched on', () => {
    expect(hasOversightPermission(rel(OVERSEES), 'can_view_requirements')).toBe(false)
    expect(
      hasOversightPermission(
        rel(OVERSEES, { permissions: { can_view_requirements: true } }),
        'can_view_requirements'
      )
    ).toBe(true)
  })

  it('lets a relationship narrow what its type grants', () => {
    const r = rel(OVERSEES, { permissions: { can_view_documents: false } })
    expect(hasOversightPermission(r, 'can_view_documents')).toBe(false)
    expect(hasOversightPermission(r, 'can_view_housing')).toBe(true)
  })

  it('never lets an override exceed the type', () => {
    const r = rel(SUPPORTS, {
      permissions: { can_view_members: true, can_view_housing: true, can_view_requirements: true },
    })
    expect(hasOversightPermission(r, 'can_view_members')).toBe(false)
    expect(hasOversightPermission(r, 'can_view_housing')).toBe(false)
    expect(hasOversightPermission(r, 'can_view_requirements')).toBe(false)
  })

  it('fails closed on malformed stored json', () => {
    expect(hasOversightPermission(rel(null), 'can_view_members')).toBe(false)
    expect(hasOversightPermission(rel('yes'), 'can_view_members')).toBe(false)
    expect(hasOversightPermission(rel({ can_view_members: 'true' }), 'can_view_members')).toBe(
      false
    )
    expect(hasOversightPermission(rel(OVERSEES, { permissions: 'x' }), 'can_view_members')).toBe(
      true
    )
  })
})

describe('effectiveOversightPermissions', () => {
  it('summarises every permission for the pilot supporter (Alumni Chapter)', () => {
    const e = effectiveOversightPermissions(rel(SUPPORTS))
    expect(e.can_view_alumni).toBe(true)
    expect(e.can_view_leadership).toBe(true)
    expect(e.can_view_members).toBe(false)
    expect(e.can_view_housing).toBe(false)
    expect(e.can_view_financials).toBe(false)
  })
})

describe('setOversightPermission', () => {
  it('switches an opt-in permission on and keeps unrelated settings', () => {
    const result = setOversightPermission(
      { typePermissions: OVERSEES, settings: { proposed_by: 'parent', locked: { a: true } } },
      'can_view_requirements',
      true
    )
    expect(result).toEqual({
      ok: true,
      settings: {
        proposed_by: 'parent',
        locked: { a: true },
        permissions: { can_view_requirements: true },
      },
    })
  })

  it('removes the override when a switch returns to its default', () => {
    const on = setOversightPermission(
      { typePermissions: OVERSEES, settings: { permissions: { can_view_requirements: true } } },
      'can_view_requirements',
      false
    )
    expect(on).toEqual({ ok: true, settings: {} })
    const narrowed = setOversightPermission(
      { typePermissions: OVERSEES, settings: { permissions: { can_view_documents: false } } },
      'can_view_documents',
      true
    )
    expect(narrowed).toEqual({ ok: true, settings: {} })
  })

  it('stores a narrowing override', () => {
    const result = setOversightPermission(
      { typePermissions: OVERSEES, settings: null },
      'can_view_documents',
      false
    )
    expect(result).toEqual({ ok: true, settings: { permissions: { can_view_documents: false } } })
  })

  it('refuses a permission the relationship type does not allow', () => {
    const result = setOversightPermission(
      { typePermissions: SUPPORTS, settings: {} },
      'can_view_members',
      true
    )
    expect(result.ok).toBe(false)
  })
})

describe('oversight audience', () => {
  const rel = (settings: unknown, status = 'active') => ({ status, settings })
  const admin = { isAdmin: true, isOfficer: false }
  const officer = { isAdmin: false, isOfficer: true }
  const member = { isAdmin: false, isOfficer: false }

  it('defaults to admins and officers', () => {
    expect(oversightAudience({})).toBe('officers')
    expect(oversightAudience(null)).toBe('officers')
    expect(oversightAudience({ audience: 'everyone' })).toBe('officers')
    expect(oversightAudience({ audience: 'admins' })).toBe('admins')
  })

  it('lets admins in always, officers unless narrowed, plain members never', () => {
    expect(canViewOversight(admin, rel({}))).toBe(true)
    expect(canViewOversight(admin, rel({ audience: 'admins' }))).toBe(true)
    expect(canViewOversight(officer, rel({}))).toBe(true)
    expect(canViewOversight(officer, rel({ audience: 'admins' }))).toBe(false)
    expect(canViewOversight(member, rel({}))).toBe(false)
  })

  it('shows nothing through a relationship that is not active', () => {
    expect(canViewOversight(admin, rel({}, 'pending'))).toBe(false)
    expect(canViewOversight(officer, rel({}, 'ended'))).toBe(false)
  })

  it('stores only a narrowed audience and keeps the other settings', () => {
    const base = { proposed_by: 'parent', permissions: { can_view_housing: false } }
    expect(setOversightAudience(base, 'admins')).toEqual({ ...base, audience: 'admins' })
    expect(setOversightAudience({ ...base, audience: 'admins' }, 'officers')).toEqual(base)
    expect(setOversightAudience(null, 'officers')).toEqual({})
  })
})
