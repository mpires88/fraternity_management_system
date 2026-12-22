import { z } from 'zod'
import { isValidTimeZone } from '@/lib/utils/dates'

// Review tightening #5: every jsonb settings write surface validates — three
// tiers of free-form jsonb flow into getGroupContext on every page load.

const settingKey = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/)
const dotKey = z.string().regex(/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]{0,39}$/)

export const terminologySchema = z
  .record(settingKey, z.string().min(1).max(60))
  .refine((r) => Object.keys(r).length <= 40, { message: 'Too many terminology keys' })

export const governanceSchema = z
  .object({
    bid_vote_threshold: z.number().min(0).max(1).optional(),
    quorum: z.number().min(0).max(1).optional(),
  })
  .strict()

const timeZoneField = z
  .string()
  .max(60)
  .refine(isValidTimeZone, { message: 'Pick a time zone from the list' })
  .optional()

/** The group's own basics — settings only the group decides; no tier above
 * it (national or overseeing group) accepts a `general` section. */
export const groupGeneralSettingsSchema = z
  .object({
    time_zone: timeZoneField,
    // Days an outgoing officer keeps access after rollover (0 = none)
    handover_days: z.number().int().min(0).max(60).optional(),
    // Candidates get the "All active members" requirements (false = they do not)
    candidates_count_as_active: z.boolean().optional(),
    // Hours after publishing in which an admin can still correct a requirement
    requirement_fix_hours: z.number().int().min(0).max(168).optional(),
    // Phase 20.5b: harder changes to published requirements
    requirement_change_approver: z.enum(['presiding_officer', 'exec_board']).optional(),
    requirement_change_notice_days: z.number().int().min(0).max(30).optional(),
    board_vote_rule: z
      .enum(['majority_all', 'majority_voting', 'two_thirds', 'unanimous'])
      .optional(),
    board_tie_rule: z.enum(['fails', 'presiding_decides']).optional(),
    // Phase 20.10: the review committee (absent = off) and its grace period
    review_committee_subgroup_id: z.string().uuid().optional(),
    review_grace_days: z.number().int().min(0).max(60).optional(),
    // Phase 21.1: days to publish minutes after a meeting (0 = no deadline)
    minutes_publish_days: z.number().int().min(0).max(30).optional(),
    late_counts_as_present: z.boolean().optional(),
    agenda_request_hours: z.number().int().min(0).max(168).optional(),
  })
  .strict()

export const featureSetSchema = z
  .record(settingKey, z.boolean())
  .refine((r) => Object.keys(r).length <= 40, { message: 'Too many feature keys' })

export const lockedSchema = z
  .record(dotKey, z.boolean())
  .refine((r) => Object.keys(r).length <= 80, { message: 'Too many locked keys' })

/** parent_organizations.settings shape (national tier). */
export const nationalSettingsSchema = z
  .object({
    terminology: terminologySchema.optional(),
    governance: governanceSchema.optional(),
    features_default: featureSetSchema.optional(),
    locked: lockedSchema.optional(),
  })
  .strict()

/** The overseer tier inside group_relationships.settings (18.6): a full-form
 * save, so every section is present (empty = nothing set). */
export const overseerSettingsSchema = z
  .object({
    terminology: terminologySchema,
    governance: governanceSchema,
    locked: lockedSchema,
  })
  .strict()

export const updateOverseerSettingsSchema = z.object({
  relationship_id: z.string().uuid(),
  settings: overseerSettingsSchema,
})

/** groups.settings shape (group tier — no locked marker; groups are the
 * bottom of the hierarchy). */
export const groupSettingsSchema = z
  .object({
    terminology: terminologySchema.optional(),
    governance: governanceSchema.optional(),
    general: groupGeneralSettingsSchema.optional(),
  })
  .strict()

/** 16.5 national settings save (full-form; sections merge over what's stored). */
export const updateNationalSettingsSchema = z.object({
  id: z.string().uuid(),
  settings: nationalSettingsSchema,
})

/** 16.5 per-key group override write: set values and/or clear overrides.
 * Value types per section are enforced after the merge via
 * groupSettingsSchema — this shape only bounds the envelope. */
export const groupSettingsWriteSchema = z
  .object({
    set: z.record(dotKey, z.union([z.string().min(1).max(60), z.number(), z.boolean()])).optional(),
    clear: z.array(dotKey).max(80).optional(),
  })
  .strict()
  .refine((w) => Object.keys(w.set ?? {}).length > 0 || (w.clear ?? []).length > 0, {
    message: 'Nothing to change',
  })

/** platform_settings editable fields (16.7). */
export const platformSettingsSchema = z.object({
  product_name: z.string().min(1).max(120),
  logo_url: z.string().url().max(500).nullable().optional(),
  support_email: z.string().email().max(255).nullable().optional(),
  primary_domain: z
    .string()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/)
    .max(255)
    .nullable()
    .optional(),
  default_features: featureSetSchema.optional(),
  default_terminology: terminologySchema.optional(),
  default_governance: governanceSchema.optional(),
})

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date')

/** Rush period on a group (groups.settings.recruitment). null clears it. */
export const rushPeriodSchema = z
  .object({ period: z.object({ starts_on: isoDate, ends_on: isoDate }).strict().nullable() })
  .strict()
  .refine((v) => v.period === null || v.period.ends_on >= v.period.starts_on, {
    message: 'The last day cannot be before the first day',
  })
