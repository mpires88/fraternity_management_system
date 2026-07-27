/**
 * Three-tier settings resolution (Phase 16.2):
 *
 *   effective = group override ?? national override ?? platform default
 *
 * …except that a HIGHER tier may mark a key `locked`, which forces its value
 * on every tier below (e.g. the national org locks the new-member label to
 * "candidate" — chapters cannot override). Same mental model as
 * status-overrides-role in lib/utils/permissions.ts: a higher tier can only
 * restrict, never be overridden from below.
 *
 * Pure module — no DB access. dal/platform-settings.ts loads the three
 * tiers; this file decides.
 */

export type SettingsTier = 'platform' | 'national' | 'group'

export type SettingDefinition = {
  /** Dot-path key, e.g. 'terminology.new_member_label' */
  key: string
  label: string
  /** Whether national/platform may lock this key against lower overrides */
  lockable: boolean
}

/**
 * The known settings keys. UIs iterate this; the resolver accepts any key
 * (unknown keys simply fall through the tiers) so adding a key here is
 * enough to surface it everywhere.
 */
export const SETTINGS_REGISTRY: SettingDefinition[] = [
  { key: 'terminology.new_member_label', label: 'New-member label', lockable: true },
  { key: 'terminology.chapter_label', label: 'Chapter label', lockable: true },
  { key: 'terminology.house_label', label: 'House label', lockable: true },
  { key: 'terminology.room_draw_label', label: 'Room-draw label', lockable: true },
  { key: 'governance.bid_vote_threshold', label: 'Bid vote threshold', lockable: true },
  { key: 'governance.quorum', label: 'Voting quorum', lockable: true },
]

export type TierValues = {
  /** Flat dot-keyed values, e.g. { 'terminology.new_member_label': 'candidate' } */
  values: Record<string, unknown>
  /** Keys this tier forces on the tiers below it */
  locked?: Record<string, boolean>
}

export type ResolvedSetting = {
  value: unknown
  /** Which tier supplied the effective value ('none' when no tier has it) */
  source: SettingsTier | 'none'
  /** True when a tier above the group forced this value */
  locked: boolean
}

export type SettingsTiers = {
  platform: TierValues
  national?: TierValues | null
  group?: TierValues | null
}

const has = (tier: TierValues | null | undefined, key: string) =>
  tier != null && tier.values[key] !== undefined

export function resolveSetting(key: string, tiers: SettingsTiers): ResolvedSetting {
  const { platform, national, group } = tiers

  // A higher tier's lock wins outright — platform above national above group
  if (platform.locked?.[key] && has(platform, key)) {
    return { value: platform.values[key], source: 'platform', locked: true }
  }
  if (national?.locked?.[key] && has(national, key)) {
    return { value: national.values[key], source: 'national', locked: true }
  }

  if (has(group, key)) return { value: group!.values[key], source: 'group', locked: false }
  if (has(national, key)) return { value: national!.values[key], source: 'national', locked: false }
  if (has(platform, key)) return { value: platform.values[key], source: 'platform', locked: false }
  return { value: undefined, source: 'none', locked: false }
}

export function resolveSettings(
  keys: string[],
  tiers: SettingsTiers
): Record<string, ResolvedSetting> {
  const out: Record<string, ResolvedSetting> = {}
  for (const key of keys) out[key] = resolveSetting(key, tiers)
  return out
}

export type EffectiveSettings = Record<string, ResolvedSetting>

/**
 * Flattens the stored jsonb shape ({ terminology: {...}, governance: {...} })
 * into the resolver's dot-keyed form. Non-object sections are ignored —
 * settings jsonb is validated at the write surfaces (Zod), but reads stay
 * defensive against legacy garbage.
 */
export function flattenSettingsJson(
  raw: Record<string, unknown> | null | undefined,
  sections: string[] = ['terminology', 'governance']
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const section of sections) {
    const sub = raw[section]
    if (sub && typeof sub === 'object' && !Array.isArray(sub)) {
      for (const [k, v] of Object.entries(sub as Record<string, unknown>)) {
        if (v !== undefined && v !== null) out[`${section}.${k}`] = v
      }
    }
  }
  return out
}

/** The stored `locked` marker: { locked: { '<dot key>': true } }. */
export function extractLockedJson(
  raw: Record<string, unknown> | null | undefined
): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  const locked = raw && typeof raw === 'object' ? raw.locked : null
  if (locked && typeof locked === 'object' && !Array.isArray(locked)) {
    for (const [k, v] of Object.entries(locked as Record<string, unknown>)) {
      if (v === true) out[k] = true
    }
  }
  return out
}
