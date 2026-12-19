import { describe, expect, it } from 'vitest'
import {
  activeAssignment,
  formatAddressLines,
  groupAddresses,
  isBlankAddress,
  type StoredAddress,
  tenantAddress,
} from '@/lib/utils/addresses'

const blank = {
  street_address: null,
  street_address_2: null,
  city: null,
  state: null,
  zip_code: null,
  country: null,
}

function row(over: Partial<StoredAddress>): StoredAddress {
  return { ...blank, id: 'x', kind: 'mailing', starts_on: null, ended_on: null, ...over }
}

describe('isBlankAddress', () => {
  it('treats null, empty and whitespace-only fields as blank', () => {
    expect(isBlankAddress(null)).toBe(true)
    expect(isBlankAddress({ ...blank, city: '  ' })).toBe(true)
    expect(isBlankAddress({ ...blank, zip_code: '02139' })).toBe(false)
  })
})

describe('formatAddressLines', () => {
  it('joins city, state and ZIP on one line', () => {
    expect(
      formatAddressLines({
        ...blank,
        street_address: '1 Main St',
        street_address_2: 'Apt 2',
        city: 'Boston',
        state: 'MA',
        zip_code: '02115',
        country: 'USA',
      })
    ).toEqual(['1 Main St', 'Apt 2', 'Boston, MA 02115', 'USA'])
  })

  it('drops missing parts', () => {
    expect(formatAddressLines({ ...blank, state: 'TX' })).toEqual(['TX'])
    expect(formatAddressLines({ ...blank, zip_code: '78701' })).toEqual(['78701'])
    expect(formatAddressLines(null)).toEqual([])
  })
})

describe('groupAddresses', () => {
  it('picks the open row per kind and orders history newest first', () => {
    const g = groupAddresses([
      row({ id: 'm-old', ended_on: '2025-06-01' }),
      row({ id: 'm', street_address: 'Home' }),
      row({ id: 'c-old', kind: 'current', ended_on: '2026-01-10' }),
      row({ id: 'c', kind: 'current', street_address: 'Dorm' }),
    ])
    expect(g.mailing?.id).toBe('m')
    expect(g.current?.id).toBe('c')
    expect(g.past.map((r) => r.id)).toEqual(['c-old', 'm-old'])
    expect(g.residence).toBeNull()
  })
})

describe('activeAssignment', () => {
  const rows = [
    { id: 'a', starts_on: '2026-01-01', ends_on: '2026-05-31' },
    { id: 'b', starts_on: '2026-09-01', ends_on: null },
  ]
  it('returns the assignment covering today, inclusive of both ends', () => {
    expect(activeAssignment(rows, '2026-05-31')?.id).toBe('a')
    expect(activeAssignment(rows, '2026-09-01')?.id).toBe('b')
  })
  it('returns null between assignments', () => {
    expect(activeAssignment(rows, '2026-07-04')).toBeNull()
  })
})

describe('tenantAddress', () => {
  it('prefers mailing, falls back to current, else null', () => {
    const mailing = row({ street_address: 'Home' })
    const current = row({ kind: 'current', street_address: 'Dorm' })
    expect(tenantAddress({ mailing, current })?.street_address).toBe('Home')
    expect(tenantAddress({ mailing: row({}), current })?.street_address).toBe('Dorm')
    expect(tenantAddress({ mailing: null, current: null })).toBeNull()
  })
})
