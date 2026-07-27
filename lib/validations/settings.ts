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
