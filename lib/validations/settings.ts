import { z } from 'zod'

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

/** groups.settings shape (group tier — no locked marker; groups are the
 * bottom of the hierarchy). */
export const groupSettingsSchema = z
  .object({
    terminology: terminologySchema.optional(),
    governance: governanceSchema.optional(),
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
