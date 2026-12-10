import { describe, expect, it } from 'vitest'
import { GROUP_LAYOUT_ROUTE, resolveRevalidateTargets } from './revalidate-targets'

describe('resolveRevalidateTargets', () => {
  it('maps a group feature path to the group layout', () => {
    expect(resolveRevalidateTargets(['/budget'])).toEqual([
      { path: GROUP_LAYOUT_ROUTE, type: 'layout' },
    ])
  })

  it('collapses several feature paths into one target', () => {
    expect(resolveRevalidateTargets(['/budget', '/reimbursements', '/members'])).toHaveLength(1)
  })

  it('passes real platform-admin routes through', () => {
    expect(resolveRevalidateTargets(['/platform-admin/admins', '/platform-admin'])).toEqual([
      { path: '/platform-admin/admins' },
      { path: '/platform-admin' },
    ])
  })

  it('does not treat a lookalike feature as a literal route', () => {
    expect(resolveRevalidateTargets(['/homework'])).toEqual([
      { path: GROUP_LAYOUT_ROUTE, type: 'layout' },
    ])
  })

  it('returns nothing for no paths', () => {
    expect(resolveRevalidateTargets(undefined)).toEqual([])
    expect(resolveRevalidateTargets([])).toEqual([])
  })
})
