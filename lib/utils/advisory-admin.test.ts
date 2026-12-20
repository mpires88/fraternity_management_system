import { describe, expect, it } from 'vitest'
import { exactEmailMatches, normalizeEmail, previewAdvisoryAdmin } from './advisory-admin'

const match = (full_name: string) => ({
  person_id: full_name,
  full_name,
  has_account: false,
  groups: ['Chapter'],
})

describe('previewAdvisoryAdmin', () => {
  it('no match: a new person will be created', () => {
    expect(previewAdvisoryAdmin([])).toEqual({ outcome: 'new' })
  })

  it('exactly one match: that person is reused', () => {
    expect(previewAdvisoryAdmin([match('Al Alum')])).toEqual({
      outcome: 'existing',
      match: match('Al Alum'),
    })
  })

  it('more than one match: ambiguous — the setup will refuse', () => {
    const r = previewAdvisoryAdmin([match('Al Alum'), match('Al Other')])
    expect(r.outcome).toBe('ambiguous')
  })
})

describe('exactEmailMatches', () => {
  const row = (personal_email: string | null, school_email: string | null) => ({
    personal_email,
    school_email,
  })

  it('matches either address, ignoring case and surrounding spaces', () => {
    const rows = [row('Al@Example.com', null), row(null, 'al@example.com'), row('x@y.z', null)]
    expect(exactEmailMatches(rows, '  AL@example.COM ')).toHaveLength(2)
    expect(normalizeEmail('  AL@example.COM ')).toBe('al@example.com')
  })

  it('drops a pattern-only match: "_" is not a wildcard here', () => {
    const rows = [row('a_b@example.com', null), row('axb@example.com', null)]
    expect(exactEmailMatches(rows, 'a_b@example.com')).toEqual([rows[0]])
  })

  it('ignores people with no email at all', () => {
    expect(exactEmailMatches([row(null, null)], 'a@b.co')).toEqual([])
  })
})
