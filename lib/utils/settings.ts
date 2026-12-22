/**
 * Tiered settings resolution (Phase 16.2; overseer tier added in 18.6):
 *
 *   effective = group override ?? overseer ?? national override ?? platform default
 *
 * The overseer tier is the group that `oversees` this one (for the pilot, the
 * housing corporation over the chapter). It sits between national and group:
 * national can lock it, it can lock the group.
 *
 * …except that a HIGHER tier may mark a key `locked`, which forces its value
 * on every tier below (e.g. the national org locks the new-member label to
 * "candidate" — chapters cannot override). Same mental model as
 * status-overrides-role in lib/utils/permissions.ts: a higher tier can only
 * restrict, never be overridden from below.
 *
 * Pure module — no DB access. dal/platform-settings.ts loads the tiers;
 * this file decides.
 */

import { DEFAULT_TIME_ZONE, isValidTimeZone } from '@/lib/utils/dates'

export type SettingsTier = 'platform' | 'national' | 'overseer' | 'group'

export type SettingDefinition = {
  /** Dot-path key, e.g. 'terminology.new_member_label' */
  key: string
  label: string
  /** Whether a higher tier may lock this key against lower overrides */
  lockable: boolean
  /** False = the national organization neither sets nor locks it; anything
   * stored for the key at that tier is ignored. Default true. */
  national?: boolean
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
  // Phase 19: deadlines and event times are entered in chapter time (IANA
  // name). The chapter's own setting: neither the national (its chapters span
  // every time zone) nor the overseeing group sets or locks it (user
  // decisions 2026-12-19).
  { key: 'general.time_zone', label: 'Time zone', lockable: false, national: false },
  // Days an outgoing officer keeps access after term rollover. The group's
  // own call (user decision 2026-12-18): never inherited or locked from above
  {
    key: 'general.handover_days',
    label: 'Officer handover period',
    lockable: false,
    national: false,
  },
  // Whether candidates count as active members for "All active members"
  // requirements. The chapter's own call (user decision 2026-12-21).
  {
    key: 'general.candidates_count_as_active',
    label: 'Candidates count as active members',
    lockable: false,
    national: false,
  },
  // Hours after publishing in which an admin can still correct a
  // requirement. The chapter's own call (user decision 2026-12-21).
  {
    key: 'general.requirement_fix_hours',
    label: 'Time to correct a published requirement',
    lockable: false,
    national: false,
  },
  // Phase 20.5b: who approves a harder change to a published requirement,
  // how the executive board votes, and how much warning members get. The
  // chapter's own calls (user decisions 2026-12-21).
  {
    key: 'general.requirement_change_approver',
    label: 'Who approves a harder requirement change',
    lockable: false,
    national: false,
  },
  {
    key: 'general.requirement_change_notice_days',
    label: 'Notice before a requirement change takes effect',
    lockable: false,
    national: false,
  },
  {
    key: 'general.board_vote_rule',
    label: 'What passes an executive board vote',
    lockable: false,
    national: false,
  },
  {
    key: 'general.board_tie_rule',
    label: 'What a tied executive board vote means',
    lockable: false,
    national: false,
  },
  // Phase 20.10: which subgroup reviews unfinished obligations (absent =
  // off) and how long after the due date before someone is referred. The
  // chapter's own calls (user decision 2026-12-21).
  {
    key: 'general.review_committee_subgroup_id',
    label: 'Review committee',
    lockable: false,
    national: false,
  },
  {
    key: 'general.review_grace_days',
    label: 'Days after the due date before a referral',
    lockable: false,
    national: false,
  },
  // Phase 21.1: days after a meeting ends that the note-taker has to
  // publish the minutes (0 = no deadline). The chapter's own call.
  {
    key: 'general.minutes_publish_days',
    label: 'Days to publish minutes after a meeting',
    lockable: false,
    national: false,
  },
  {
    key: 'general.agenda_request_hours',
    label: 'Hours before a meeting that agenda requests close',
    lockable: false,
    national: false,
  },
  {
    key: 'general.late_counts_as_present',
    label: 'A late arrival counts as present',
    lockable: false,
    national: false,
  },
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
  /** The overseeing group's tier (`group_relationships.settings`), if any */
  overseer?: TierValues | null
  group?: TierValues | null
}

const has = (tier: TierValues | null | undefined, key: string) =>
  tier != null && tier.values[key] !== undefined

export function resolveSetting(key: string, tiers: SettingsTiers): ResolvedSetting {
  const { platform, national, overseer, group } = tiers

  // A higher tier's lock wins outright — platform, then national, then overseer
  if (platform.locked?.[key] && has(platform, key)) {
    return { value: platform.values[key], source: 'platform', locked: true }
  }
  if (national?.locked?.[key] && has(national, key)) {
    return { value: national.values[key], source: 'national', locked: true }
  }
  if (overseer?.locked?.[key] && has(overseer, key)) {
    return { value: overseer.values[key], source: 'overseer', locked: true }
  }

  if (has(group, key)) return { value: group!.values[key], source: 'group', locked: false }
  if (has(overseer, key)) return { value: overseer!.values[key], source: 'overseer', locked: false }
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
  sections: string[] = ['terminology', 'governance', 'general']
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

// ── Write-surface helpers (16.5) ──────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v != null && typeof v === 'object' && !Array.isArray(v)

/**
 * National tier from `parent_organizations.settings`. Includes pre-16.5
 * back-compat: rush stored the national bid threshold at the TOP level
 * (`settings.bid_vote_threshold`, migration 20260720000001) — surface it as
 * `governance.bid_vote_threshold` unless the sectioned key is set, so old
 * configs keep resolving instead of being masked by the platform default.
 */
export function nationalTierFromJson(
  raw: Record<string, unknown> | null | undefined
): TierValues | null {
  if (!isRecord(raw)) return null
  const values = flattenSettingsJson(raw)
  if (
    values['governance.bid_vote_threshold'] === undefined &&
    typeof raw.bid_vote_threshold === 'number'
  ) {
    values['governance.bid_vote_threshold'] = raw.bid_vote_threshold
  }
  const locked = extractLockedJson(raw)
  // Settings the national has no say in: drop whatever is stored for them
  for (const def of SETTINGS_REGISTRY) {
    if (def.national === false) {
      delete values[def.key]
      delete locked[def.key]
    }
  }
  return { values, locked }
}

/**
 * Overseer tier from `group_relationships.settings` — the same sectioned
 * shape as the national tier ({ terminology, governance, locked }), living
 * beside the relationship's `permissions` / `proposed_by` keys.
 */
export function overseerTierFromJson(
  raw: Record<string, unknown> | null | undefined
): TierValues | null {
  if (!isRecord(raw)) return null
  const values = flattenSettingsJson(raw)
  const locked = extractLockedJson(raw)
  // Settings only the group itself decides: drop whatever is stored for them
  for (const def of SETTINGS_REGISTRY) {
    if (!def.lockable) {
      delete values[def.key]
      delete locked[def.key]
    }
  }
  return { values, locked }
}

/** Who a locked or inherited value comes from, for messages and badges. */
export function describeSettingsTier(
  source: SettingsTier | 'none',
  names: { national?: string | null; overseer?: string | null } = {}
): string {
  if (source === 'national') return names.national ?? 'the national organization'
  if (source === 'overseer') return names.overseer ?? 'the overseeing group'
  if (source === 'group') return 'this group'
  return 'the platform'
}

export type NationalSettingsSections = {
  terminology?: Record<string, string>
  governance?: Record<string, number | undefined>
  features_default?: Record<string, boolean>
  locked?: Record<string, boolean>
}

/** Replaces the named sections of a settings json, keeping every other key. */
function replaceSections(
  current: Record<string, unknown> | null | undefined,
  sections: Record<string, Record<string, unknown> | undefined>
): Record<string, unknown> {
  const out: Record<string, unknown> = isRecord(current) ? { ...current } : {}
  for (const [name, entries] of Object.entries(sections)) {
    if (entries === undefined) continue
    const clean = Object.fromEntries(
      Object.entries(entries).filter(([, v]) => v !== undefined && v !== null)
    )
    if (Object.keys(clean).length === 0) delete out[name]
    else out[name] = clean
  }
  return out
}

const onlyTrue = (locked: Record<string, boolean> | undefined) =>
  locked === undefined
    ? undefined
    : Object.fromEntries(Object.entries(locked).filter(([, v]) => v === true))

/**
 * Replaces the managed sections of `parent_organizations.settings` from a
 * full-form save, preserving every OTHER top-level key (rush's legacy
 * `bid_vote_threshold` lives there — see getBidVoteThresholdDal). A section
 * that comes back empty is removed; `locked` keeps only literal `true`
 * entries. An omitted (undefined) section is left untouched.
 */
export function mergeNationalSettingsSections(
  current: Record<string, unknown> | null | undefined,
  sections: NationalSettingsSections
): Record<string, unknown> {
  return replaceSections(current, {
    terminology: sections.terminology,
    governance: sections.governance,
    features_default: sections.features_default,
    locked: onlyTrue(sections.locked),
  })
}

// ── Overseer tier write surface (18.6) ────────────────────────────────────

/** The settings an overseeing group may set or lock for the group below it. */
export const OVERSEER_SETTINGS: SettingDefinition[] = SETTINGS_REGISTRY.filter((d) => d.lockable)

export type OverseerSettingsSections = {
  terminology: Record<string, string>
  governance: Record<string, number | undefined>
  locked: Record<string, boolean>
}

/**
 * Checks a full-form overseer save: every value must be for a setting an
 * overseer may set, and a lock needs a value to force (the resolver ignores
 * a lock with nothing behind it — refuse it here so the form cannot claim a
 * lock that does nothing).
 */
export function checkOverseerSettings(sections: OverseerSettingsSections): string | null {
  const allowed = new Map(OVERSEER_SETTINGS.map((d) => [d.key, d]))
  const values = flattenSettingsJson(sections)
  for (const key of Object.keys(values)) {
    if (!allowed.has(key)) return `"${key}" is not a setting an overseeing group can set`
  }
  for (const [key, on] of Object.entries(sections.locked)) {
    if (!on) continue
    const def = allowed.get(key)
    if (!def) return `"${key}" cannot be locked`
    if (values[key] === undefined) return `Give "${def.label}" a value before locking it`
  }
  return null
}

/**
 * Replaces the overseer tier inside `group_relationships.settings` from a
 * full-form save, keeping the relationship's other keys (`permissions`,
 * `audience`, `proposed_by`). The tier has no `general` section: those
 * settings are the group's own.
 */
export function mergeOverseerSettingsSections(
  current: Record<string, unknown> | null | undefined,
  sections: OverseerSettingsSections
): Record<string, unknown> {
  return replaceSections(current, {
    terminology: sections.terminology,
    governance: sections.governance,
    // No overseer-settable key lives here any more; clear what an earlier
    // version may have stored (the time zone)
    general: {},
    locked: onlyTrue(sections.locked),
  })
}

export type GroupSettingsWrite = {
  set?: Record<string, string | number | boolean>
  clear?: string[]
}

export type ApplyGroupWriteResult =
  | { ok: true; settings: Record<string, unknown>; terminology: Record<string, unknown> }
  | { ok: false; error: string }

/**
 * Applies a per-key override write to the group's two settings columns.
 * Rejects keys outside SETTINGS_REGISTRY and — the review-tightening-#4
 * enforcement boundary; the disabled UI control is presentation only — keys
 * locked at a higher tier (caller re-resolves `effective` at write time).
 * Clearing a locked key stays allowed: the override is inert under a lock,
 * removing it is hygiene. Terminology writes also drop the key from the
 * legacy `groups.terminology` column, which otherwise shadows
 * `groups.settings` in the resolver. Unmanaged top-level keys (e.g.
 * `legacy_bid_vote_threshold`) pass through untouched.
 */
export function applyGroupSettingsWrite(
  current: { settings: Record<string, unknown>; terminology: Record<string, unknown> },
  effective: EffectiveSettings,
  write: GroupSettingsWrite
): ApplyGroupWriteResult {
  const registry = new Map(SETTINGS_REGISTRY.map((d) => [d.key, d]))
  const setEntries = Object.entries(write.set ?? {})
  const clearKeys = write.clear ?? []
  if (setEntries.length === 0 && clearKeys.length === 0) {
    return { ok: false, error: 'Nothing to change' }
  }

  for (const key of [...setEntries.map(([k]) => k), ...clearKeys]) {
    if (!registry.has(key)) return { ok: false, error: `Unknown setting: ${key}` }
  }
  for (const [key] of setEntries) {
    const resolved = effective[key]
    if (resolved?.locked) {
      return {
        ok: false,
        error: `"${registry.get(key)?.label}" is locked by ${describeSettingsTier(resolved.source)} and cannot be overridden`,
      }
    }
  }

  const settings: Record<string, unknown> = isRecord(current.settings)
    ? { ...current.settings }
    : {}
  const terminology: Record<string, unknown> = isRecord(current.terminology)
    ? { ...current.terminology }
    : {}

  for (const [key, value] of setEntries) {
    const [section, sub] = key.split('.')
    const existing = settings[section]
    settings[section] = { ...(isRecord(existing) ? existing : {}), [sub]: value }
    if (section === 'terminology') delete terminology[sub]
  }
  for (const key of clearKeys) {
    const [section, sub] = key.split('.')
    const existing = settings[section]
    if (isRecord(existing)) {
      const { [sub]: _removed, ...rest } = existing
      if (Object.keys(rest).length === 0) delete settings[section]
      else settings[section] = rest
    }
    if (section === 'terminology') delete terminology[sub]
  }

  return { ok: true, settings, terminology }
}

/**
 * The chapter's time zone (setting `general.time_zone`), falling back to the
 * platform default when unset or not a zone this runtime knows. Officers enter
 * deadlines and event times in this zone (Phase 19).
 */
export function chapterTimeZone(effective: EffectiveSettings | null | undefined): string {
  const value = effective?.['general.time_zone']?.value
  return typeof value === 'string' && isValidTimeZone(value) ? value : DEFAULT_TIME_ZONE
}

/**
 * The same zone read straight from a group's stored `settings` — for code that
 * has the group row but not the resolved tiers. Equivalent to
 * `chapterTimeZone` because no tier above the group sets the time zone, and to
 * the SQL helper `group_today()`.
 */
export function groupOwnTimeZone(groupSettings: unknown): string {
  const general = isRecord(groupSettings) ? groupSettings.general : null
  const value = isRecord(general) ? general.time_zone : null
  return typeof value === 'string' && isValidTimeZone(value) ? value : DEFAULT_TIME_ZONE
}

/** Platform default for `general.handover_days`. */
export const DEFAULT_HANDOVER_DAYS = 14
export const MAX_HANDOVER_DAYS = 60

/**
 * How many days an outgoing officer keeps their position's access after term
 * rollover, so they can help the incoming officer (user decision 2026-12-18).
 * 0 = access ends the day rollover runs.
 *
 * A group-level setting: only the group's own value counts. Anything a higher
 * tier holds for the key is ignored (and the national write surface rejects
 * it), so the fallback is always the built-in default.
 */
export function handoverDays(effective: EffectiveSettings | null | undefined): number {
  const resolved = effective?.['general.handover_days']
  const value = resolved?.source === 'group' ? resolved.value : undefined
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_HANDOVER_DAYS
    ? value
    : DEFAULT_HANDOVER_DAYS
}

/** The status slug of a candidate / pledge / new member. */
export const CANDIDATE_STATUS_SLUG = 'candidate'

/**
 * Whether candidates count as active members, and so get every requirement
 * that is for "All active members" (user decision 2026-12-21). Yes until the
 * chapter says otherwise, which is how it worked before the setting existed.
 * Read straight from the group's stored `settings`: no tier above the group
 * sets it, and the SQL twin `requirement_audience_person_ids` reads the same
 * place.
 */
export function groupOwnCandidatesCountAsActive(groupSettings: unknown): boolean {
  const general = isRecord(groupSettings) ? groupSettings.general : null
  return !(isRecord(general) && general.candidates_count_as_active === false)
}

/** The same, from resolved settings (only the group's own value counts). */
export function candidatesCountAsActive(effective: EffectiveSettings | null | undefined): boolean {
  const resolved = effective?.['general.candidates_count_as_active']
  return !(resolved?.source === 'group' && resolved.value === false)
}

/** Platform default for `general.requirement_fix_hours`. */
export const DEFAULT_FIX_WINDOW_HOURS = 48
export const MAX_FIX_WINDOW_HOURS = 168

const saneFixHours = (value: unknown): number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= MAX_FIX_WINDOW_HOURS
    ? value
    : DEFAULT_FIX_WINDOW_HOURS

/**
 * How many hours after publishing an admin can still correct a requirement
 * (user decision 2026-12-21). 0 = locked the moment it is published. Read
 * straight from the group's stored `settings`: no tier above the group sets
 * it, and the SQL twin `requirement_fix_window(group_id)` reads the same place.
 */
export function groupOwnFixWindowHours(groupSettings: unknown): number {
  const general = isRecord(groupSettings) ? groupSettings.general : null
  return saneFixHours(isRecord(general) ? general.requirement_fix_hours : undefined)
}

/** The same, from resolved settings (only the group's own value counts). */
export function fixWindowHours(effective: EffectiveSettings | null | undefined): number {
  const resolved = effective?.['general.requirement_fix_hours']
  return saneFixHours(resolved?.source === 'group' ? resolved.value : undefined)
}

/*
 * Phase 20.5b: change proposals. The group's own settings; the database
 * reads the same stored values (`group_general_choice`,
 * `requirement_change_notice`, migration 20261221000012).
 */

export const CHANGE_APPROVERS = ['presiding_officer', 'exec_board'] as const
export type ChangeApprover = (typeof CHANGE_APPROVERS)[number]
export const BOARD_VOTE_RULES = [
  'majority_all',
  'majority_voting',
  'two_thirds',
  'unanimous',
] as const
export type BoardVoteRule = (typeof BOARD_VOTE_RULES)[number]
export const BOARD_TIE_RULES = ['fails', 'presiding_decides'] as const
export type BoardTieRule = (typeof BOARD_TIE_RULES)[number]

export const DEFAULT_CHANGE_NOTICE_DAYS = 7
export const MAX_CHANGE_NOTICE_DAYS = 30

function ownChoice<T extends string>(
  effective: EffectiveSettings | null | undefined,
  key: string,
  allowed: readonly T[],
  fallback: T
): T {
  const resolved = effective?.[key]
  const value = resolved?.source === 'group' ? resolved.value : undefined
  return allowed.includes(value as T) ? (value as T) : fallback
}

/** Who approves a harder change: the presiding officer unless the group chose the board. */
export function changeApprover(effective: EffectiveSettings | null | undefined): ChangeApprover {
  return ownChoice(
    effective,
    'general.requirement_change_approver',
    CHANGE_APPROVERS,
    'presiding_officer'
  )
}

export function boardVoteRule(effective: EffectiveSettings | null | undefined): BoardVoteRule {
  return ownChoice(effective, 'general.board_vote_rule', BOARD_VOTE_RULES, 'majority_all')
}

export function boardTieRule(effective: EffectiveSettings | null | undefined): BoardTieRule {
  return ownChoice(effective, 'general.board_tie_rule', BOARD_TIE_RULES, 'fails')
}

/** Days of warning members get before a date set by an approved change. */
export function changeNoticeDays(effective: EffectiveSettings | null | undefined): number {
  const resolved = effective?.['general.requirement_change_notice_days']
  const value = resolved?.source === 'group' ? resolved.value : undefined
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_CHANGE_NOTICE_DAYS
    ? value
    : DEFAULT_CHANGE_NOTICE_DAYS
}

/*
 * Phase 20.10: the review committee. The group's own settings; the database
 * reads the same stored values (`review_committee_subgroup`, `review_grace`,
 * migration 20261221000016).
 */
export const DEFAULT_REVIEW_GRACE_DAYS = 7
export const MAX_REVIEW_GRACE_DAYS = 60

/** The subgroup that reviews unfinished obligations; null = off. */
export function reviewCommitteeSubgroupId(
  effective: EffectiveSettings | null | undefined
): string | null {
  const resolved = effective?.['general.review_committee_subgroup_id']
  const value = resolved?.source === 'group' ? resolved.value : undefined
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Days after the due date before someone is referred. */
export function reviewGraceDays(effective: EffectiveSettings | null | undefined): number {
  const resolved = effective?.['general.review_grace_days']
  const value = resolved?.source === 'group' ? resolved.value : undefined
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_REVIEW_GRACE_DAYS
    ? value
    : DEFAULT_REVIEW_GRACE_DAYS
}

/*
 * Phase 21.1: the publishing deadline for minutes. The group's own setting;
 * the database reads the same stored value (`minutes_publish_days`,
 * migration 20261221000017).
 */
export const DEFAULT_MINUTES_PUBLISH_DAYS = 3
export const MAX_MINUTES_PUBLISH_DAYS = 30

/** Days after a meeting ends that the note-taker has to publish; 0 = no deadline. */
export function minutesPublishDays(effective: EffectiveSettings | null | undefined): number {
  const resolved = effective?.['general.minutes_publish_days']
  const value = resolved?.source === 'group' ? resolved.value : undefined
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MAX_MINUTES_PUBLISH_DAYS
    ? value
    : DEFAULT_MINUTES_PUBLISH_DAYS
}

/**
 * Does arriving late at a meeting count as present for attendance-rate
 * requirements. The group's own setting; the database reads the same stored
 * value (`late_counts_as_present`).
 */
export function lateCountsAsPresent(effective: EffectiveSettings | null | undefined): boolean {
  const resolved = effective?.['general.late_counts_as_present']
  return !(resolved?.source === 'group' && resolved.value === false)
}

/**
 * Hours before a meeting at which members' requests for agenda time close
 * (0 = open until it starts). The group's own setting; the database reads
 * the same stored value (`agenda_request_hours`, default 24).
 */
export function agendaRequestHours(effective: EffectiveSettings | null | undefined): number {
  const resolved = effective?.['general.agenda_request_hours']
  const value = resolved?.source === 'group' ? resolved.value : null
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 168
    ? value
    : 24
}
