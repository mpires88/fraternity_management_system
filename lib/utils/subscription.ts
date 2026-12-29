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
/** Who counts toward a plan's limit on people. */
export type PeopleCounted = 'officers' | 'everyone'

/** Which groups a plan can be given to. */
export type PlanAppliesTo = 'primary' | 'secondary' | 'any'

export type PlanTerms = {
  price_per_member_cents: number | null
  minimum_cents: number | null
  flat_price_cents: number | null
  yearly_months: number
  /** flat plans: how many people the price covers; null = no limit */
  included_people?: number | null
  /** who counts toward that number */
  people_counted?: PeopleCounted
  /** more people are sold this many at a time */
  extra_block_size?: number | null
  /** the price of one such block, a month */
  extra_block_cents?: number | null
  /** on a group's subscription: blocks its admin has approved */
  approved_extra_blocks?: number
}

export type SubscriptionPlan = PlanTerms & {
  id: string
  name: string
  description: string | null
  applies_to: PlanAppliesTo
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
  /** people who count toward the limit today (see people_counted) */
  people_count?: number
  /** whether going past the limit is refused, or only shown */
  people_limit_enforced?: boolean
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
  if (terms.flat_price_cents != null) {
    return (
      terms.flat_price_cents + (terms.approved_extra_blocks ?? 0) * (terms.extra_block_cents ?? 0)
    )
  }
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

// ── People on an add-on group (Phase 28.4) ───────────────────────────────

/** How many people the subscription covers, or null when its plan has no limit. */
export function peopleCovered(terms: PlanTerms): number | null {
  if (terms.included_people == null) return null
  return terms.included_people + (terms.approved_extra_blocks ?? 0) * (terms.extra_block_size ?? 0)
}

/** Blocks needed to cover this many people. */
export function blocksNeeded(people: number, terms: PlanTerms): number {
  if (terms.included_people == null || !terms.extra_block_size) return 0
  return Math.max(0, Math.ceil((people - terms.included_people) / terms.extra_block_size))
}

/** The people a limit counts, in words: for sentences like "covers 10 …". */
export function countedWords(mode: PeopleCounted | null | undefined): string {
  return mode === 'everyone'
    ? 'current members and officers'
    : 'people who hold an office or an admin role'
}

/** True when a plan can be given to this kind of group. */
export function planFits(plan: Pick<SubscriptionPlan, 'applies_to'>, isPrimary: boolean): boolean {
  return plan.applies_to === 'any' || plan.applies_to === (isPrimary ? 'primary' : 'secondary')
}

/** "Covers 15 people; each further 10 is $20.00 a month", or null with no limit. */
export function peopleLine(terms: PlanTerms): string | null {
  if (terms.included_people == null) return null
  const who =
    terms.people_counted === 'everyone'
      ? 'current members and officers'
      : terms.included_people === 1
        ? 'person'
        : 'people'
  const base = `Covers ${terms.included_people} ${who}`
  if (!terms.extra_block_size || terms.extra_block_cents == null) return base
  return `${base}; each further ${terms.extra_block_size} is ${formatCents(terms.extra_block_cents)} a month`
}

/** What the database says more people would cost (`extra_people_quote`). */
export type ExtraPeopleQuote = {
  people_count: number
  included_people: number
  block_size: number
  block_cents: number
  billing_period: BillingPeriod
  blocks_now: number
  blocks_to: number
  covers_now: number
  covers_to: number
  /** the extra blocks' price for a whole period from now on */
  period_extra_cents: number
  /** the rest of the period under way; null when nothing is being charged */
  part_charge_cents: number | null
  renews_on: string | null
}

export type PeopleApproval = {
  id: string
  approved_at: string
  approved_by_name: string | null
  blocks_from: number
  blocks_to: number
  block_size: number
  block_cents: number
  billing_period: BillingPeriod
  part_charge_cents: number | null
}

/** The sentence an admin agrees to. `renews` is an already formatted date. */
export function quoteLine(q: ExtraPeopleQuote, renews: string | null): string {
  const per = q.billing_period === 'yearly' ? 'a year' : 'a month'
  if (q.blocks_to < q.blocks_now) {
    return `This group will cover ${q.covers_to} people instead of ${q.covers_now}. Nothing is refunded for the period under way; the lower price starts with the next one.`
  }
  const added = (q.covers_to - q.covers_now).toString()
  const on = q.period_extra_cents
  const part =
    q.part_charge_cents != null
      ? ` The next bill also carries ${formatCents(q.part_charge_cents)} for the rest of this period${renews ? `, up to ${renews}` : ''}.`
      : ' Nothing is charged for it yet.'
  return `This adds room for ${added} more people (${q.covers_to} in all). Extra people will then cost ${formatCents(on)} ${per}.${part}`
}

/**
 * True for the sentence the database gives when a role or office would
 * take a group past the people its plan covers. Screens that give a role
 * use it to offer the extra cost in place (Phase 28.5).
 */
export function isPeopleLimitError(message: string | null | undefined): boolean {
  return !!message && /plan covers \d+ (people|current members)/.test(message)
}

/** The fewest blocks that make room for one more person than there are now. */
export function blocksForOneMore(people: number, terms: PlanTerms): number {
  return Math.max((terms.approved_extra_blocks ?? 0) + 1, blocksNeeded(people + 1, terms))
}
