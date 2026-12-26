/**
 * Subscription arithmetic and wording. Pure: no database, no clock.
 * Money is whole cents throughout.
 */

export const SUBSCRIPTION_STATUSES = [
  'complimentary',
  'trial',
  'active',
  'past_due',
  'cancelled',
] as const
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number]

export const BILLING_PERIODS = ['monthly', 'yearly'] as const
export type BillingPeriod = (typeof BILLING_PERIODS)[number]

/** The priced part of a plan, or of the copy a group was given. */
export type PlanTerms = {
  price_per_member_cents: number | null
  minimum_cents: number | null
  flat_price_cents: number | null
  yearly_months: number
}

export type SubscriptionPlan = PlanTerms & {
  id: string
  name: string
  description: string | null
  applies_to: 'primary' | 'secondary'
  features: string[]
  is_active: boolean
  sort_order: number
}

export type GroupSubscription = PlanTerms & {
  group_id: string
  plan_id: string | null
  plan_name: string | null
  status: SubscriptionStatus
  billing_period: BillingPeriod
  features: string[] | null
  trial_ends_on: string | null
  renews_on: string | null
  past_due_since: string | null
  billing_name: string | null
  billing_email: string | null
  is_primary: boolean
  member_count: number
}

export type GroupSubscriptionRow = GroupSubscription & {
  group_name: string
  group_type: string | null
  organization_name: string
  organization_code: string | null
}

export type SubscriptionPayment = {
  id: string
  paid_on: string
  amount_cents: number
  period_start: string | null
  period_end: string | null
  member_count: number | null
  description: string | null
}

/** One month's charge: a flat price, or per member with a floor. Null when the terms carry no price. */
export function monthlyCents(terms: PlanTerms, members: number): number | null {
  if (terms.flat_price_cents != null) return terms.flat_price_cents
  if (terms.price_per_member_cents == null) return null
  const byMember = terms.price_per_member_cents * Math.max(0, Math.trunc(members))
  return Math.max(byMember, terms.minimum_cents ?? 0)
}

/** What one bill comes to for the chosen period. */
export function periodCents(
  terms: PlanTerms,
  members: number,
  period: BillingPeriod
): number | null {
  const monthly = monthlyCents(terms, members)
  if (monthly == null) return null
  return period === 'yearly' ? monthly * terms.yearly_months : monthly
}

/** True when the member count is below the point where the minimum stops applying. */
export function minimumApplies(terms: PlanTerms, members: number): boolean {
  if (terms.price_per_member_cents == null || !terms.minimum_cents) return false
  return terms.price_per_member_cents * members < terms.minimum_cents
}

export function formatCents(cents: number): string {
  const whole = cents % 100 === 0
  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })
}

/** "$3 per member a month, $75 minimum" or "$50 a month". */
export function priceLine(terms: PlanTerms): string {
  if (terms.flat_price_cents != null) return `${formatCents(terms.flat_price_cents)} a month`
  if (terms.price_per_member_cents == null) return 'No price set'
  const base = `${formatCents(terms.price_per_member_cents)} per member a month`
  return terms.minimum_cents ? `${base}, ${formatCents(terms.minimum_cents)} minimum` : base
}

/** "Pay yearly and 2 months are free", or '' when yearly costs the full twelve. */
export function yearlyLine(terms: PlanTerms): string {
  const free = 12 - terms.yearly_months
  if (free <= 0) return ''
  return `Paying yearly, ${free} ${free === 1 ? 'month is' : 'months are'} free.`
}

export const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  complimentary: 'Complimentary',
  trial: 'Free trial',
  active: 'Active',
  past_due: 'Payment overdue',
  cancelled: 'Cancelled',
}

/** Which look the status pill takes. */
export function statusTone(status: SubscriptionStatus): 'good' | 'quiet' | 'warn' | 'bad' {
  if (status === 'active') return 'good'
  if (status === 'past_due') return 'bad'
  if (status === 'trial') return 'warn'
  return 'quiet'
}

/** One plain sentence on where the subscription stands. Dates are already formatted. */
export function standingLine(
  sub: Pick<GroupSubscription, 'status' | 'plan_name'>,
  dates: { trialEnds: string | null; renews: string | null; pastDueSince: string | null }
): string {
  const plan = sub.plan_name ?? 'a plan'
  switch (sub.status) {
    case 'complimentary':
      return 'This group is not being charged.'
    case 'trial':
      return dates.trialEnds
        ? `Trying ${plan} free until ${dates.trialEnds}.`
        : `Trying ${plan} free.`
    case 'active':
      return dates.renews ? `On ${plan}. Renews ${dates.renews}.` : `On ${plan}.`
    case 'past_due':
      return dates.pastDueSince
        ? `A payment for ${plan} has been overdue since ${dates.pastDueSince}.`
        : `A payment for ${plan} is overdue.`
    case 'cancelled':
      return dates.renews
        ? `${plan} was cancelled. It ends ${dates.renews}.`
        : `${plan} was cancelled.`
  }
}

/** Dollars typed into a form ("3", "4.50") to cents; null when blank or not a price. */
export function dollarsToCents(text: string): number | null {
  const t = text.trim().replace(/^\$/, '')
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null
  return Math.round(Number(t) * 100)
}

export function centsToDollars(cents: number | null): string {
  if (cents == null) return ''
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}

/** A kind of group a national allows beside a chapter (Phase 28.2). */
export type GroupKind = {
  id: string
  parent_organization_id: string
  slug: string
  name: string
  description: string | null
  relationship_type_id: string
  relationship_name: string
  /** what a group of this kind may see of the chapter */
  sees: Record<string, boolean>
  plan_id: string | null
  plan_name: string | null
  plan_flat_price_cents: number | null
  features: string[] | null
  is_active: boolean
  sort_order: number
}

const SEES: [string, string][] = [
  ['can_view_members', 'members'],
  ['can_view_leadership', 'officers'],
  ['can_view_events', 'events'],
  ['can_view_documents', 'documents'],
  ['can_view_financials', 'finances'],
  ['can_view_housing', 'housing'],
  ['can_view_roster_count', 'member count'],
]

/** "Sees the chapter's members, officers and events." from a relationship's permissions. */
export function seesLine(permissions: Record<string, boolean> | null | undefined): string {
  const seen = SEES.filter(([key]) => permissions?.[key] === true).map(([, label]) => label)
  if (seen.length === 0) return 'Sees nothing of the chapter.'
  const list =
    seen.length === 1 ? seen[0] : `${seen.slice(0, -1).join(', ')} and ${seen[seen.length - 1]}`
  return `Sees the chapter's ${list}.`
}

/** A short name for links and records from a typed name: "Parents' Club" -> "parents_club". */
export function kindSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^[^a-z]+/, '')
    .slice(0, 41)
  return slug
}
