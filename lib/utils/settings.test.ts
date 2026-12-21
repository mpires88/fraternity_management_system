import { describe, expect, it } from 'vitest'
import {
  groupSettingsSchema,
  nationalSettingsSchema,
  overseerSettingsSchema,
} from '@/lib/validations/settings'
import { DEFAULT_TIME_ZONE } from './dates'
import {
  applyGroupSettingsWrite,
  boardTieRule,
  boardVoteRule,
  candidatesCountAsActive,
  changeApprover,
  changeNoticeDays,
  chapterTimeZone,
  checkOverseerSettings,
  DEFAULT_HANDOVER_DAYS,
  describeSettingsTier,
  type EffectiveSettings,
  extractLockedJson,
  fixWindowHours,
  flattenSettingsJson,
  groupOwnCandidatesCountAsActive,
  groupOwnFixWindowHours,
  groupOwnTimeZone,
  handoverDays,
  mergeNationalSettingsSections,
  mergeOverseerSettingsSections,
  nationalTierFromJson,
  OVERSEER_SETTINGS,
  overseerTierFromJson,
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

describe('overseer tier (18.6)', () => {
  it('an overseer value beats national and platform, and yields to the group', () => {
    const base = {
      national: { values: { [KEY]: 'associate' } },
      overseer: { values: { [KEY]: 'candidate' } },
    }
    expect(resolveSetting(KEY, tiers(base))).toEqual({
      value: 'candidate',
      source: 'overseer',
      locked: false,
    })
    expect(resolveSetting(KEY, tiers({ ...base, group: { values: { [KEY]: 'pledge' } } }))).toEqual(
      { value: 'pledge', source: 'group', locked: false }
    )
  })

  it('an overseer LOCK beats a group override', () => {
    const r = resolveSetting(
      KEY,
      tiers({
        overseer: { values: { [KEY]: 'candidate' }, locked: { [KEY]: true } },
        group: { values: { [KEY]: 'pledge' } },
      })
    )
    expect(r).toEqual({ value: 'candidate', source: 'overseer', locked: true })
  })

  it('a national lock beats an overseer lock', () => {
    const r = resolveSetting(
      KEY,
      tiers({
        national: { values: { [KEY]: 'associate' }, locked: { [KEY]: true } },
        overseer: { values: { [KEY]: 'candidate' }, locked: { [KEY]: true } },
      })
    )
    expect(r).toEqual({ value: 'associate', source: 'national', locked: true })
  })

  it('an overseer lock without a value does not swallow the key', () => {
    const r = resolveSetting(
      KEY,
      tiers({
        overseer: { values: {}, locked: { [KEY]: true } },
        group: { values: { [KEY]: 'x' } },
      })
    )
    expect(r).toEqual({ value: 'x', source: 'group', locked: false })
  })

  it('reads the tier from relationship settings, ignoring the permission keys', () => {
    expect(overseerTierFromJson(null)).toBeNull()
    expect(
      overseerTierFromJson({
        proposed_by: 'parent',
        permissions: { can_view_requirements: true },
        terminology: { new_member_label: 'candidate' },
        locked: { 'terminology.new_member_label': true, 'governance.quorum': 'yes' },
      })
    ).toEqual({
      values: { 'terminology.new_member_label': 'candidate' },
      locked: { 'terminology.new_member_label': true },
    })
  })

  it('names the locking tier in the write error', () => {
    const effective = resolveSettings(
      [KEY],
      tiers({ overseer: { values: { [KEY]: 'candidate' }, locked: { [KEY]: true } } })
    )
    const result = applyGroupSettingsWrite({ settings: {}, terminology: {} }, effective, {
      set: { [KEY]: 'pledge' },
    })
    expect(result).toEqual({
      ok: false,
      error: '"New-member label" is locked by the overseeing group and cannot be overridden',
    })
    expect(describeSettingsTier('overseer', { overseer: 'SNHC, Inc.' })).toBe('SNHC, Inc.')
    expect(describeSettingsTier('national')).toBe('the national organization')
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

describe('nationalTierFromJson', () => {
  it('returns null for missing settings', () => {
    expect(nationalTierFromJson(null)).toBeNull()
    expect(nationalTierFromJson(undefined)).toBeNull()
  })

  it('flattens sections and extracts locks', () => {
    const tier = nationalTierFromJson({
      terminology: { new_member_label: 'candidate' },
      locked: { 'terminology.new_member_label': true },
    })
    expect(tier?.values).toEqual({ 'terminology.new_member_label': 'candidate' })
    expect(tier?.locked).toEqual({ 'terminology.new_member_label': true })
  })

  it('surfaces the legacy top-level bid threshold as governance.bid_vote_threshold', () => {
    const tier = nationalTierFromJson({ bid_vote_threshold: 0.75 })
    expect(tier?.values['governance.bid_vote_threshold']).toBe(0.75)
  })

  it('prefers the sectioned key over the legacy top-level one', () => {
    const tier = nationalTierFromJson({
      bid_vote_threshold: 0.75,
      governance: { bid_vote_threshold: 0.8 },
    })
    expect(tier?.values['governance.bid_vote_threshold']).toBe(0.8)
  })

  it('ignores a non-numeric legacy value', () => {
    const tier = nationalTierFromJson({ bid_vote_threshold: 'most' })
    expect(tier?.values['governance.bid_vote_threshold']).toBeUndefined()
  })
})

describe('mergeNationalSettingsSections', () => {
  it('replaces managed sections while preserving unknown top-level keys', () => {
    const merged = mergeNationalSettingsSections(
      { bid_vote_threshold: 0.75, terminology: { new_member_label: 'pledge' } },
      { terminology: { new_member_label: 'candidate' } }
    )
    expect(merged).toEqual({
      bid_vote_threshold: 0.75,
      terminology: { new_member_label: 'candidate' },
    })
  })

  it('leaves omitted sections untouched and removes emptied ones', () => {
    const merged = mergeNationalSettingsSections(
      { terminology: { a: 'x' }, governance: { quorum: 0.5 } },
      { governance: {} }
    )
    expect(merged).toEqual({ terminology: { a: 'x' } })
  })

  it('drops nullish values and keeps only true locks', () => {
    const merged = mergeNationalSettingsSections(null, {
      governance: { quorum: 0.6, bid_vote_threshold: undefined },
      locked: { 'governance.quorum': true, 'terminology.chapter_label': false },
      features_default: { house: false, budget: true },
    })
    expect(merged).toEqual({
      governance: { quorum: 0.6 },
      locked: { 'governance.quorum': true },
      features_default: { house: false, budget: true },
    })
  })
})

describe('applyGroupSettingsWrite', () => {
  const KEY = 'terminology.new_member_label'
  const unlocked: EffectiveSettings = {
    [KEY]: { value: 'candidate', source: 'national', locked: false },
    'governance.quorum': { value: 0.5, source: 'platform', locked: false },
  }
  const current = { settings: {}, terminology: {} }

  it('writes an unlocked override into the sectioned settings shape', () => {
    const r = applyGroupSettingsWrite(current, unlocked, { set: { [KEY]: 'pledge' } })
    expect(r).toEqual({
      ok: true,
      settings: { terminology: { new_member_label: 'pledge' } },
      terminology: {},
    })
  })

  it('removes the legacy groups.terminology entry that would shadow the write', () => {
    const r = applyGroupSettingsWrite(
      { settings: {}, terminology: { new_member_label: 'old', other: 'kept' } },
      unlocked,
      { set: { [KEY]: 'pledge' } }
    )
    expect(r.ok && r.terminology).toEqual({ other: 'kept' })
  })

  it('REJECTS a write to a key locked at a higher tier', () => {
    const locked: EffectiveSettings = {
      [KEY]: { value: 'candidate', source: 'national', locked: true },
    }
    const r = applyGroupSettingsWrite(current, locked, { set: { [KEY]: 'pledge' } })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toMatch(/locked by the national organization/)
  })

  it('rejects keys outside the registry', () => {
    const r = applyGroupSettingsWrite(current, unlocked, { set: { 'governance.evil': 1 } })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toMatch(/Unknown setting/)
  })

  it('clear removes the override from both columns, even under a lock', () => {
    const locked: EffectiveSettings = {
      [KEY]: { value: 'candidate', source: 'national', locked: true },
    }
    const r = applyGroupSettingsWrite(
      {
        settings: { terminology: { new_member_label: 'pledge' }, governance: { quorum: 0.4 } },
        terminology: { new_member_label: 'pledge' },
      },
      locked,
      { clear: [KEY] }
    )
    expect(r).toEqual({
      ok: true,
      settings: { governance: { quorum: 0.4 } },
      terminology: {},
    })
  })

  it('preserves unmanaged top-level keys like legacy_bid_vote_threshold', () => {
    const r = applyGroupSettingsWrite(
      { settings: { legacy_bid_vote_threshold: 1 }, terminology: {} },
      unlocked,
      { set: { 'governance.quorum': 0.6 } }
    )
    expect(r.ok && r.settings).toEqual({
      legacy_bid_vote_threshold: 1,
      governance: { quorum: 0.6 },
    })
  })

  it('rejects an empty write', () => {
    const r = applyGroupSettingsWrite(current, unlocked, {})
    expect(r.ok).toBe(false)
  })
})

describe('chapter time zone (Phase 19)', () => {
  const tiers = (group?: Record<string, unknown>): SettingsTiers => ({
    platform: { values: {} },
    group: group ? { values: group } : null,
  })
  const tz = (t: SettingsTiers) => chapterTimeZone(resolveSettings(['general.time_zone'], t))

  it('falls back to the platform default when unset or invalid', () => {
    expect(tz(tiers())).toBe(DEFAULT_TIME_ZONE)
    expect(tz(tiers({ 'general.time_zone': 'Mars/Base' }))).toBe(DEFAULT_TIME_ZONE)
  })

  it('takes the group override', () => {
    expect(tz(tiers({ 'general.time_zone': 'America/Chicago' }))).toBe('America/Chicago')
  })

  it('the overseeing group has no say: a stored value or lock is ignored', () => {
    const overseer = overseerTierFromJson({
      general: { time_zone: 'America/Denver', handover_days: 3 },
      terminology: { house_label: 'Lodge' },
      locked: { 'general.time_zone': true, 'terminology.house_label': true },
    })
    expect(overseer).toEqual({
      values: { 'terminology.house_label': 'Lodge' },
      locked: { 'terminology.house_label': true },
    })
    const withGroup = { platform: { values: {} }, overseer }
    expect(
      tz({ ...withGroup, group: { values: { 'general.time_zone': 'America/Chicago' } } })
    ).toBe('America/Chicago')
    // …and it is not inherited as a default either
    expect(tz(withGroup)).toBe(DEFAULT_TIME_ZONE)
    expect(
      overseerSettingsSchema.safeParse({
        terminology: {},
        governance: {},
        general: { time_zone: 'America/Denver' },
        locked: {},
      }).success
    ).toBe(false)
  })

  it('reads the stored general section', () => {
    expect(flattenSettingsJson({ general: { time_zone: 'America/Los_Angeles' } })).toEqual({
      'general.time_zone': 'America/Los_Angeles',
    })
  })

  it('accepts a time-zone write and validates the zone name', () => {
    const applied = applyGroupSettingsWrite(
      { settings: {}, terminology: {} },
      {},
      { set: { 'general.time_zone': 'America/Los_Angeles' } }
    )
    expect(applied.ok && applied.settings).toEqual({
      general: { time_zone: 'America/Los_Angeles' },
    })
    expect(
      groupSettingsSchema.safeParse({ general: { time_zone: 'America/Los_Angeles' } }).success
    ).toBe(true)
    expect(groupSettingsSchema.safeParse({ general: { time_zone: 'Mars/Base' } }).success).toBe(
      false
    )
  })
})

describe('handoverDays', () => {
  const eff = (value: unknown): EffectiveSettings => ({
    'general.handover_days': { value, source: 'group', locked: false },
  })

  it('defaults to 14 when unset or not a sane whole number', () => {
    expect(DEFAULT_HANDOVER_DAYS).toBe(14)
    expect(handoverDays(null)).toBe(14)
    expect(handoverDays({})).toBe(14)
    for (const bad of ['7', 3.5, -1, 61, Number.NaN, null]) expect(handoverDays(eff(bad))).toBe(14)
  })

  it('accepts 0 (no overlap) through the maximum', () => {
    expect(handoverDays(eff(0))).toBe(0)
    expect(handoverDays(eff(30))).toBe(30)
    expect(handoverDays(eff(60))).toBe(60)
  })

  it("counts only the group's own value — never one from a tier above", () => {
    for (const source of ['national', 'overseer', 'platform'] as const)
      expect(handoverDays({ 'general.handover_days': { value: 3, source, locked: true } })).toBe(14)
    expect(nationalSettingsSchema.safeParse({ general: { handover_days: 3 } }).success).toBe(false)
  })

  it('the national tier has no say in the time zone', () => {
    expect(
      nationalSettingsSchema.safeParse({ general: { time_zone: 'America/Chicago' } }).success
    ).toBe(false)
    // …and anything already stored there is ignored, lock included
    const national = nationalTierFromJson({
      general: { time_zone: 'America/Chicago', handover_days: 3 },
      terminology: { house_label: 'Lodge' },
      locked: { 'general.time_zone': true, 'terminology.house_label': true },
    })
    expect(national).toEqual({
      values: { 'terminology.house_label': 'Lodge' },
      locked: { 'terminology.house_label': true },
    })
    const resolved = resolveSettings(['general.time_zone'], {
      platform: { values: {} },
      national,
      group: { values: { 'general.time_zone': 'America/Denver' } },
    })
    expect(chapterTimeZone(resolved)).toBe('America/Denver')
  })

  it('is validated where group settings are written', () => {
    expect(groupSettingsSchema.safeParse({ general: { handover_days: 7 } }).success).toBe(true)
    for (const bad of [-1, 61, 2.5, '7'])
      expect(groupSettingsSchema.safeParse({ general: { handover_days: bad } }).success).toBe(false)
  })
})

describe('overseer settings write surface (18.6)', () => {
  const empty = { terminology: {}, governance: {}, locked: {} }

  it('offers only lockable settings — never the group-only time zone or handover period', () => {
    const keys = OVERSEER_SETTINGS.map((d) => d.key)
    expect(keys).toContain('terminology.house_label')
    expect(keys).not.toContain('general.time_zone')
    expect(keys).not.toContain('general.handover_days')
  })

  it('accepts values with and without locks', () => {
    expect(
      checkOverseerSettings({
        ...empty,
        terminology: { house_label: 'Lodge' },
        governance: { quorum: 0.5 },
        locked: { 'terminology.house_label': true },
      })
    ).toBeNull()
  })

  it('refuses a lock with no value behind it', () => {
    expect(checkOverseerSettings({ ...empty, locked: { 'governance.quorum': true } })).toMatch(
      /value before locking/
    )
  })

  it('refuses a setting an overseer may not set', () => {
    expect(
      checkOverseerSettings({ ...empty, general: { handover_days: '3' } } as Parameters<
        typeof checkOverseerSettings
      >[0])
    ).toMatch(/not a setting/)
    expect(checkOverseerSettings({ ...empty, locked: { 'general.time_zone': true } })).toMatch(
      /cannot be locked/
    )
    expect(checkOverseerSettings({ ...empty, locked: { 'general.handover_days': true } })).toMatch(
      /cannot be locked/
    )
  })

  it('replaces the tier and keeps the relationship keys', () => {
    const merged = mergeOverseerSettingsSections(
      {
        proposed_by: 'parent',
        audience: 'admins',
        permissions: { can_view_requirements: true },
        terminology: { house_label: 'Old' },
        general: { time_zone: 'America/Denver' },
        locked: { 'terminology.house_label': true },
      },
      { ...empty, governance: { quorum: 0.5 }, locked: { 'governance.quorum': true, x: false } }
    )
    expect(merged).toEqual({
      proposed_by: 'parent',
      audience: 'admins',
      permissions: { can_view_requirements: true },
      governance: { quorum: 0.5 },
      locked: { 'governance.quorum': true },
    })
  })

  it('an overseer lock set this way beats the group value', () => {
    const stored = mergeOverseerSettingsSections(null, {
      ...empty,
      terminology: { house_label: 'Lodge' },
      locked: { 'terminology.house_label': true },
    })
    const resolved = resolveSetting('terminology.house_label', {
      platform: { values: {} },
      overseer: overseerTierFromJson(stored),
      group: { values: { 'terminology.house_label': 'Mansion' } },
    })
    expect(resolved).toEqual({ value: 'Lodge', source: 'overseer', locked: true })
  })
})

describe('groupOwnTimeZone', () => {
  it("reads the group's stored zone", () => {
    expect(groupOwnTimeZone({ general: { time_zone: 'America/Chicago' } })).toBe('America/Chicago')
  })

  it('falls back to the default when unset, invalid or malformed', () => {
    for (const raw of [null, undefined, {}, { general: null }, { general: 'x' }, []])
      expect(groupOwnTimeZone(raw)).toBe(DEFAULT_TIME_ZONE)
    expect(groupOwnTimeZone({ general: { time_zone: 'Mars/Base' } })).toBe(DEFAULT_TIME_ZONE)
    expect(groupOwnTimeZone({ general: { time_zone: 42 } })).toBe(DEFAULT_TIME_ZONE)
  })

  it('agrees with chapterTimeZone for the same stored value', () => {
    const stored = { general: { time_zone: 'America/Denver' } }
    const effective = resolveSettings(['general.time_zone'], {
      platform: { values: {} },
      group: { values: flattenSettingsJson(stored) },
    })
    expect(groupOwnTimeZone(stored)).toBe(chapterTimeZone(effective))
  })
})

describe('candidates count as active members', () => {
  const KEY = 'general.candidates_count_as_active'

  it('is yes until the chapter says no', () => {
    expect(candidatesCountAsActive(null)).toBe(true)
    expect(candidatesCountAsActive({})).toBe(true)
    expect(
      candidatesCountAsActive({ [KEY]: { value: true, source: 'group', locked: false } })
    ).toBe(true)
    expect(
      candidatesCountAsActive({ [KEY]: { value: false, source: 'group', locked: false } })
    ).toBe(false)
  })

  it('ignores a value from any tier above the group', () => {
    expect(
      candidatesCountAsActive({ [KEY]: { value: false, source: 'national', locked: true } })
    ).toBe(true)
  })

  it('reads the same answer from the stored group settings', () => {
    expect(groupOwnCandidatesCountAsActive(null)).toBe(true)
    expect(groupOwnCandidatesCountAsActive({ general: {} })).toBe(true)
    expect(groupOwnCandidatesCountAsActive({ general: { candidates_count_as_active: 'no' } })).toBe(
      true
    )
    expect(
      groupOwnCandidatesCountAsActive({ general: { candidates_count_as_active: false } })
    ).toBe(false)
  })

  it('is written into the general section', () => {
    const r = applyGroupSettingsWrite(
      { settings: {}, terminology: {} },
      {},
      { set: { [KEY]: false } }
    )
    expect(r.ok && r.settings.general).toEqual({ candidates_count_as_active: false })
  })
})

describe('fix window hours', () => {
  const eff = (value: unknown): EffectiveSettings => ({
    'general.requirement_fix_hours': { value, source: 'group', locked: false },
  })

  it('is 48 until the group says otherwise, or when the value is not sane', () => {
    expect(fixWindowHours(null)).toBe(48)
    expect(groupOwnFixWindowHours({ general: {} })).toBe(48)
    for (const bad of ['24', 1.5, -1, 169, null]) {
      expect(fixWindowHours(eff(bad))).toBe(48)
      expect(groupOwnFixWindowHours({ general: { requirement_fix_hours: bad } })).toBe(48)
    }
  })

  it('accepts 0 (locked right away) through a week', () => {
    expect(fixWindowHours(eff(0))).toBe(0)
    expect(fixWindowHours(eff(168))).toBe(168)
    expect(groupOwnFixWindowHours({ general: { requirement_fix_hours: 24 } })).toBe(24)
  })

  it('ignores a value from a tier above the group', () => {
    expect(
      fixWindowHours({
        'general.requirement_fix_hours': { value: 0, source: 'national', locked: true },
      })
    ).toBe(48)
  })
})

describe('change proposal settings (20.5b)', () => {
  const own = (key: string, value: unknown): EffectiveSettings => ({
    [key]: { value, source: 'group', locked: false },
  })

  it('default to the presiding officer, a majority of the board, a tie fails, 7 days', () => {
    expect(changeApprover(null)).toBe('presiding_officer')
    expect(boardVoteRule({})).toBe('majority_all')
    expect(boardTieRule(undefined)).toBe('fails')
    expect(changeNoticeDays(null)).toBe(7)
  })

  it("read the group's own choice", () => {
    expect(changeApprover(own('general.requirement_change_approver', 'exec_board'))).toBe(
      'exec_board'
    )
    expect(boardVoteRule(own('general.board_vote_rule', 'two_thirds'))).toBe('two_thirds')
    expect(boardTieRule(own('general.board_tie_rule', 'presiding_decides'))).toBe(
      'presiding_decides'
    )
    expect(changeNoticeDays(own('general.requirement_change_notice_days', 0))).toBe(0)
  })

  it('fall back on anything that is not a known choice or comes from above', () => {
    expect(changeApprover(own('general.requirement_change_approver', 'anyone'))).toBe(
      'presiding_officer'
    )
    expect(changeNoticeDays(own('general.requirement_change_notice_days', 31))).toBe(7)
    expect(
      boardVoteRule({
        'general.board_vote_rule': { value: 'unanimous', source: 'national', locked: true },
      })
    ).toBe('majority_all')
  })
})
