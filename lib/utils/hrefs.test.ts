import { describe, expect, it } from 'vitest'
import { buildGroupHref, orgCodeProblem } from './hrefs'

const path = { orgCode: 'sn-mit', groupSlug: 'chapter' }

describe('buildGroupHref', () => {
  it('joins the group path with the feature path', () => {
    expect(buildGroupHref(path, '/requirements')).toBe('/sn-mit/chapter/requirements')
  })

  it('normalizes a missing leading slash', () => {
    expect(buildGroupHref(path, 'polls')).toBe('/sn-mit/chapter/polls')
  })

  it('keeps nested feature paths intact', () => {
    expect(buildGroupHref(path, '/requirements/abc-123')).toBe(
      '/sn-mit/chapter/requirements/abc-123'
    )
  })
})

describe('orgCodeProblem', () => {
  it('accepts short readable codes', () => {
    expect(orgCodeProblem('sn-mit')).toBeNull()
    expect(orgCodeProblem('sn-mit-2')).toBeNull()
  })
  it('rejects bad shapes, lengths and page names', () => {
    expect(orgCodeProblem('s')).not.toBeNull()
    expect(orgCodeProblem('SN-MIT')).not.toBeNull()
    expect(orgCodeProblem('sn--mit')).not.toBeNull()
    expect(orgCodeProblem('sn mit')).not.toBeNull()
    expect(orgCodeProblem('home')).not.toBeNull()
    expect(orgCodeProblem('platform-admin')).not.toBeNull()
  })
})
