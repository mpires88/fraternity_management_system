import { describe, expect, it } from 'vitest'
import {
  extractLockedJson,
  flattenSettingsJson,
  resolveSetting,
  resolveSettings,
  type SettingsTiers,
} from './settings'

const KEY = 'terminology.new_member_label'

function tiers(overrides: Partial<SettingsTiers> = {}): SettingsTiers {
  return {
    platform: { values: { [KEY]: 'new member' } },
    national: null,
    group: null,
    ...overrides,
  }
}

describe('resolveSetting', () => {
  it('falls through to the platform default when no tier overrides', () => {
    expect(resolveSetting(KEY, tiers())).toEqual({
      value: 'new member',
      source: 'platform',
      locked: false,
    })
  })

  it('national beats platform', () => {
    const r = resolveSetting(KEY, tiers({ national: { values: { [KEY]: 'associate' } } }))
    expect(r).toEqual({ value: 'associate', source: 'national', locked: false })
  })

  it('group override wins over national and platform', () => {
    const r = resolveSetting(
      KEY,
      tiers({
        national: { values: { [KEY]: 'associate' } },
        group: { values: { [KEY]: 'candidate' } },
      })
    )
    expect(r).toEqual({ value: 'candidate', source: 'group', locked: false })
  })

  it('a national LOCK beats a group override', () => {
    const r = resolveSetting(
      KEY,
      tiers({
        national: { values: { [KEY]: 'candidate' }, locked: { [KEY]: true } },
        group: { values: { [KEY]: 'pledge' } },
      })
    )
    expect(r).toEqual({ value: 'candidate', source: 'national', locked: true })
  })

  it('a platform lock beats both national and group', () => {
    const r = resolveSetting(KEY, {
      platform: { values: { [KEY]: 'new member' }, locked: { [KEY]: true } },
      national: { values: { [KEY]: 'associate' }, locked: { [KEY]: true } },
      group: { values: { [KEY]: 'pledge' } },
    })
    expect(r).toEqual({ value: 'new member', source: 'platform', locked: true })
  })

  it('a lock without a value at that tier does not swallow the key', () => {
    const r = resolveSetting(
      KEY,
      tiers({
        national: { values: {}, locked: { [KEY]: true } },
        group: { values: { [KEY]: 'pledge' } },
      })
    )
    // National locked the key but supplies no value — the lock is inert
    expect(r).toEqual({ value: 'pledge', source: 'group', locked: false })
  })

  it('a missing key resolves to none', () => {
    expect(resolveSetting('governance.unknown', tiers())).toEqual({
      value: undefined,
      source: 'none',
      locked: false,
    })
  })

  it('locks on OTHER keys do not affect this one', () => {
    const r = resolveSetting(
      KEY,
      tiers({
        national: {
          values: { [KEY]: 'associate', 'governance.quorum': 0.6 },
          locked: { 'governance.quorum': true },
        },
        group: { values: { [KEY]: 'candidate' } },
      })
    )
    expect(r.value).toBe('candidate')
    expect(r.locked).toBe(false)
  })
})

describe('resolveSettings', () => {
  it('resolves each key independently', () => {
    const out = resolveSettings([KEY, 'governance.quorum'], {
      platform: { values: { [KEY]: 'new member', 'governance.quorum': 0.5 } },
      national: {
        values: { 'governance.quorum': 0.66 },
        locked: { 'governance.quorum': true },
      },
      group: { values: { [KEY]: 'candidate', 'governance.quorum': 0.9 } },
    })
    expect(out[KEY]).toEqual({ value: 'candidate', source: 'group', locked: false })
    expect(out['governance.quorum']).toEqual({ value: 0.66, source: 'national', locked: true })
  })
})

describe('flattenSettingsJson', () => {
  it('flattens known sections to dot keys and skips nullish values', () => {
    expect(
      flattenSettingsJson({
        terminology: { new_member_label: 'candidate', empty: null },
        governance: { quorum: 0.5 },
        junk: 'ignored',
      })
    ).toEqual({ 'terminology.new_member_label': 'candidate', 'governance.quorum': 0.5 })
  })

  it('tolerates garbage shapes', () => {
    expect(flattenSettingsJson(null)).toEqual({})
    expect(flattenSettingsJson({ terminology: 'not-an-object' })).toEqual({})
    expect(flattenSettingsJson({ governance: [1, 2] })).toEqual({})
  })
})

describe('extractLockedJson', () => {
  it('keeps only literal true entries', () => {
    expect(extractLockedJson({ locked: { a: true, b: false, c: 'yes' } })).toEqual({ a: true })
  })

  it('tolerates garbage shapes', () => {
    expect(extractLockedJson(null)).toEqual({})
    expect(extractLockedJson({ locked: 'all' })).toEqual({})
  })
})
