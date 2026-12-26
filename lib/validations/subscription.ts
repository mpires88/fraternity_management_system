import { z } from 'zod'
import { FEATURE_CATALOG } from '@/lib/constants/features'
import { BILLING_PERIODS, SUBSCRIPTION_STATUSES } from '@/lib/utils/subscription'

const FEATURE_KEYS = FEATURE_CATALOG.map((f) => f.key) as [string, ...string[]]
const cents = z.number().int().min(0).max(10_000_000)
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

export const planSchema = z
  .object({
    id: z.string().uuid().nullable(),
    name: z.string().trim().min(1, 'Give the plan a name').max(60),
    description: z.string().trim().max(300).nullable(),
    applies_to: z.enum(['primary', 'secondary']),
    price_per_member_cents: cents.max(100_000).nullable(),
    minimum_cents: cents.nullable(),
    flat_price_cents: cents.nullable(),
    yearly_months: z.number().int().min(1).max(12),
    features: z.array(z.enum(FEATURE_KEYS)).max(FEATURE_KEYS.length),
    is_active: z.boolean(),
    sort_order: z.number().int().min(0).max(1000),
    included_people: z.number().int().min(1).max(10_000).nullable(),
    extra_block_size: z.number().int().min(1).max(1000).nullable(),
    extra_block_cents: cents.nullable(),
  })
  .refine(
    (p) => {
      const set = [p.included_people, p.extra_block_size, p.extra_block_cents].filter(
        (v) => v != null
      ).length
      return set === 0 || (set === 3 && p.applies_to === 'secondary')
    },
    { message: 'A limit on people needs all three numbers, and only add-on plans have one.' }
  )
  .refine(
    (p) =>
      p.applies_to === 'primary'
        ? p.price_per_member_cents != null && p.flat_price_cents == null
        : p.flat_price_cents != null && p.price_per_member_cents == null && p.minimum_cents == null,
    { message: 'A chapter plan is priced per member; an add-on plan has one flat price.' }
  )
export type PlanInput = z.infer<typeof planSchema>

export const setSubscriptionSchema = z.object({
  group_id: z.string().uuid(),
  /** null keeps the terms the group already has */
  plan_id: z.string().uuid().nullable(),
  status: z.enum(SUBSCRIPTION_STATUSES),
  billing_period: z.enum(BILLING_PERIODS),
  trial_ends_on: day.nullable(),
  renews_on: day.nullable(),
})
export type SetSubscriptionInput = z.infer<typeof setSubscriptionSchema>

export const billingContactSchema = z.object({
  name: z.string().trim().max(120),
  email: z.union([
    z.literal(''),
    z.string().trim().email('That email address does not look right'),
  ]),
})
export type BillingContactInput = z.infer<typeof billingContactSchema>

export const groupKindSchema = z.object({
  id: z.string().uuid().nullable(),
  parent_organization_id: z.string().uuid(),
  /** used only when adding; a kind keeps its short name */
  slug: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/, 'Give the kind a name with letters in it'),
  name: z.string().trim().min(1, 'Give the kind a name').max(60),
  description: z.string().trim().max(300).nullable(),
  relationship_type_id: z.string().uuid(),
  plan_id: z.string().uuid().nullable(),
  /** null = the usual starting features */
  features: z.array(z.enum(FEATURE_KEYS)).max(FEATURE_KEYS.length).nullable(),
  is_active: z.boolean(),
  sort_order: z.number().int().min(0).max(1000),
})
export type GroupKindInput = z.infer<typeof groupKindSchema>

export const kindsForOrganizationSchema = z.object({ organization_id: z.string().uuid() })

export const lapseSettingsSchema = z
  .object({
    enabled: z.boolean(),
    readOnlyDays: z.number().int().min(0).max(365),
    lockDays: z.number().int().min(0).max(730),
  })
  .refine((v) => v.lockDays >= v.readOnlyDays, {
    message: 'The lock cannot come before read-only.',
  })

export const extraPeopleSchema = z.object({
  blocks_to: z.number().int().min(0).max(100),
})

export const peopleLimitSchema = z.object({ enabled: z.boolean() })
