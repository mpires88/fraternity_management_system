import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { type Lapse, parseLapse } from '@/lib/utils/lapse'
import type {
  ExtraPeopleQuote,
  GroupKind,
  GroupSubscription,
  GroupSubscriptionRow,
  PeopleApproval,
  SubscriptionPayment,
  SubscriptionPlan,
} from '@/lib/utils/subscription'
import type {
  GroupKindInput,
  PlanInput,
  SetSubscriptionInput,
} from '@/lib/validations/subscription'

// Phase 28.1 tables and functions are not in the generated types until
// `npm run types:db` is re-run after the migration is pushed.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

const PLAN_COLUMNS =
  'id, name, description, applies_to, price_per_member_cents, minimum_cents, flat_price_cents, yearly_months, features, is_active, sort_order, included_people, extra_block_size, extra_block_cents, people_counted'

/** Every plan, retired ones included. Platform admins only (RLS); others get none. */
export async function listPlansDal(supabase: DbClient): Promise<SubscriptionPlan[]> {
  const { data } = await untyped(supabase)
    .from('subscription_plans')
    .select(PLAN_COLUMNS)
    .order('sort_order')
    .order('name')
  return (data as SubscriptionPlan[] | null) ?? []
}

/** Adds a plan, or changes one. Groups already on it keep the terms they have. */
export async function savePlanDal(
  supabase: DbClient,
  input: PlanInput
): Promise<MutationResult<void>> {
  const { id, ...fields } = input
  const row = { ...fields, updated_at: new Date().toISOString() }
  const query = id
    ? untyped(supabase).from('subscription_plans').update(row).eq('id', id).select('id')
    : untyped(supabase).from('subscription_plans').insert(row).select('id')
  const { data, error } = await query
  if (error) {
    return {
      success: false,
      error: error.code === '23505' ? 'Another plan already has that name.' : error.message,
    }
  }
  if (!data?.length) return { success: false, error: 'The plan was not saved.' }
  return { success: true }
}

/** Every group with its subscription. Platform admins only. */
export async function listGroupSubscriptionsDal(
  supabase: DbClient
): Promise<GroupSubscriptionRow[]> {
  const { data } = await untyped(supabase).rpc('list_group_subscriptions')
  return (data as GroupSubscriptionRow[] | null) ?? []
}

/** One group's subscription, for its own admins and platform admins; null for anyone else. */
export async function getGroupSubscriptionDal(
  supabase: DbClient,
  groupId: string
): Promise<GroupSubscription | null> {
  const { data } = await untyped(supabase).rpc('get_group_subscription', { p_group_id: groupId })
  return (data as GroupSubscription | null) ?? null
}

/** Payments recorded for a group, newest first. Empty until billing is built. */
export async function listGroupPaymentsDal(
  supabase: DbClient,
  groupId: string
): Promise<SubscriptionPayment[]> {
  const { data } = await untyped(supabase)
    .from('subscription_payments')
    .select('id, paid_on, amount_cents, period_start, period_end, member_count, description')
    .eq('group_id', groupId)
    .order('paid_on', { ascending: false })
    .limit(100)
  return (data as SubscriptionPayment[] | null) ?? []
}

/** Platform admins put a group on a plan or change where it stands. */
export async function setGroupSubscriptionDal(
  supabase: DbClient,
  input: SetSubscriptionInput
): Promise<MutationResult<void>> {
  const { error } = await untyped(supabase).rpc('set_group_subscription', {
    p_group_id: input.group_id,
    p_plan_id: input.plan_id,
    p_status: input.status,
    p_billing_period: input.billing_period,
    p_trial_ends_on: input.trial_ends_on,
    p_renews_on: input.renews_on,
  })
  if (error) return { success: false, error: error.message }
  return { success: true }
}

/** The group's own admins say who gets the bill. */
export async function setBillingContactDal(
  supabase: DbClient,
  groupId: string,
  name: string,
  email: string
): Promise<MutationResult<void>> {
  const { error } = await untyped(supabase).rpc('set_billing_contact', {
    p_group_id: groupId,
    p_name: name,
    p_email: email,
  })
  if (error) return { success: false, error: error.message }
  return { success: true }
}

type KindRow = Omit<
  GroupKind,
  'relationship_name' | 'sees' | 'plan_name' | 'plan_flat_price_cents'
> & {
  org_relationship_types: { name: string; default_permissions: Record<string, boolean> } | null
  subscription_plans: { name: string; flat_price_cents: number | null } | null
}

const KIND_COLUMNS =
  'id, parent_organization_id, slug, name, description, relationship_type_id, plan_id, features, is_active, sort_order, org_relationship_types(name, default_permissions), subscription_plans(name, flat_price_cents)'

const toKind = ({
  org_relationship_types: rel,
  subscription_plans: plan,
  ...k
}: KindRow): GroupKind => ({
  ...k,
  relationship_name: rel?.name ?? '',
  sees: rel?.default_permissions ?? {},
  plan_name: plan?.name ?? null,
  plan_flat_price_cents: plan?.flat_price_cents ?? null,
})

/** A national's kinds of group, retired ones included. Platform admins only (RLS). */
export async function listGroupKindsDal(
  supabase: DbClient,
  parentOrganizationId: string
): Promise<GroupKind[]> {
  const { data } = await untyped(supabase)
    .from('group_kinds')
    .select(KIND_COLUMNS)
    .eq('parent_organization_id', parentOrganizationId)
    .order('sort_order')
    .order('name')
  return ((data as unknown as KindRow[] | null) ?? []).map(toKind)
}

/** The kinds on offer for one chapter: its national's, without the retired ones. */
export async function listGroupKindsForOrganizationDal(
  supabase: DbClient,
  organizationId: string
): Promise<GroupKind[]> {
  const { data: org } = await supabase
    .from('organizations')
    .select('parent_organization_id')
    .eq('id', organizationId)
    .maybeSingle()
  if (!org?.parent_organization_id) return []
  const kinds = await listGroupKindsDal(supabase, org.parent_organization_id)
  return kinds.filter((k) => k.is_active)
}

/** How a group can relate to a chapter, with what each lets it see. */
export async function listRelationshipChoicesDal(
  supabase: DbClient
): Promise<{ id: string; name: string; sees: Record<string, boolean> }[]> {
  const { data } = await supabase
    .from('org_relationship_types')
    .select('id, name, default_permissions')
    .order('name')
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    sees: (t.default_permissions ?? {}) as Record<string, boolean>,
  }))
}

/** Adds a kind, or changes one. A kind keeps its national and short name. */
export async function saveGroupKindDal(
  supabase: DbClient,
  input: GroupKindInput
): Promise<MutationResult<void>> {
  const { id, parent_organization_id, slug, ...fields } = input
  const query = id
    ? untyped(supabase).from('group_kinds').update(fields).eq('id', id).select('id')
    : untyped(supabase)
        .from('group_kinds')
        .insert({ ...fields, parent_organization_id, slug })
        .select('id')
  const { data, error } = await query
  if (error) {
    return {
      success: false,
      error:
        error.code === '23505' ? 'This national already has a kind with that name.' : error.message,
    }
  }
  if (!data?.length) return { success: false, error: 'The kind was not saved.' }
  return { success: true }
}

/** Where a group stands on an overdue payment. Any fault reads as no lapse. */
export async function getGroupLapseDal(supabase: DbClient, groupId: string): Promise<Lapse> {
  const { data, error } = await untyped(supabase).rpc('group_lapse', { p_group_id: groupId })
  return parseLapse(error ? null : data)
}

export type LapseSettings = { enabled: boolean; readOnlyDays: number; lockDays: number }

/** The overdue-payment switch and its two periods. Off, 14 and 45 until set. */
export async function getLapseSettingsDal(supabase: DbClient): Promise<LapseSettings> {
  const { data } = await untyped(supabase)
    .from('platform_settings')
    .select('lapse_enabled, lapse_read_only_days, lapse_lock_days')
    .maybeSingle()
  const row = data as {
    lapse_enabled?: boolean
    lapse_read_only_days?: number
    lapse_lock_days?: number
  } | null
  return {
    enabled: row?.lapse_enabled === true,
    readOnlyDays: row?.lapse_read_only_days ?? 14,
    lockDays: row?.lapse_lock_days ?? 45,
  }
}

/** Platform admins only (RLS on platform_settings). */
export async function updateLapseSettingsDal(
  supabase: DbClient,
  settings: LapseSettings,
  updatedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('platform_settings')
    .update({
      lapse_enabled: settings.enabled,
      lapse_read_only_days: settings.readOnlyDays,
      lapse_lock_days: settings.lockDays,
      updated_by: updatedBy,
      updated_at: new Date().toISOString(),
    })
    .eq('id', true)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Settings not saved — platform admin required' }
  return { success: true }
}

/** What more (or fewer) people would cost. The database checks who is asking. */
export async function getExtraPeopleQuoteDal(
  supabase: DbClient,
  groupId: string,
  blocksTo: number
): Promise<MutationResult<ExtraPeopleQuote>> {
  const { data, error } = await untyped(supabase).rpc('extra_people_quote', {
    p_group_id: groupId,
    p_blocks_to: blocksTo,
  })
  if (error || !data) return { success: false, error: error?.message ?? 'No price found' }
  return { success: true, data: data as ExtraPeopleQuote }
}

/** A group admin agrees to cover more people, or gives blocks back. */
export async function approveExtraPeopleDal(
  supabase: DbClient,
  groupId: string,
  blocksTo: number
): Promise<MutationResult<void>> {
  const { error } = await untyped(supabase).rpc('approve_extra_people', {
    p_group_id: groupId,
    p_blocks_to: blocksTo,
  })
  if (error) return { success: false, error: error.message }
  return { success: true }
}

/** Every approval for the group, newest first. RLS: its admins and platform admins. */
export async function listPeopleApprovalsDal(
  supabase: DbClient,
  groupId: string
): Promise<PeopleApproval[]> {
  const { data } = await untyped(supabase)
    .from('subscription_people_approvals')
    .select(
      'id, approved_at, blocks_from, blocks_to, block_size, block_cents, billing_period, part_charge_cents, persons(full_name)'
    )
    .eq('group_id', groupId)
    .order('approved_at', { ascending: false })
    .limit(50)
  return (
    (data ?? []) as unknown as (PeopleApproval & { persons: { full_name: string } | null })[]
  ).map(({ persons, ...row }) => ({ ...row, approved_by_name: persons?.full_name ?? null }))
}

/**
 * Refuses, before anything is written, when adding this person would take
 * the group past the people its plan covers (Phase 28.8). `personId` is
 * null for someone new. The message carries the PEOPLE_LIMIT mark, so the
 * action engine passes it on and the screen can offer the extra cost.
 */
export async function assertPeopleRoomDal(
  supabase: DbClient,
  groupId: string,
  personId: string | null,
  roleTypeId: string,
  statusId: string | null | undefined
): Promise<void> {
  if (!statusId) return
  const { data } = await untyped(supabase).rpc('people_limit_refusal', {
    p_group_id: groupId,
    p_person_id: personId,
    p_role_type_id: roleTypeId,
    p_status_id: statusId,
  })
  if (typeof data === 'string' && data) throw new UserFacingError(data)
}

/** Whether a plan hides the features it leaves out. Off until set. */
export async function getPlanFeaturesEnabledDal(supabase: DbClient): Promise<boolean> {
  const { data } = await untyped(supabase)
    .from('platform_settings')
    .select('plan_features_enabled')
    .maybeSingle()
  return (data as { plan_features_enabled?: boolean } | null)?.plan_features_enabled === true
}

/** Platform admins only (RLS on platform_settings). */
export async function setPlanFeaturesEnabledDal(
  supabase: DbClient,
  enabled: boolean,
  updatedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('platform_settings')
    .update({
      plan_features_enabled: enabled,
      updated_by: updatedBy,
      updated_at: new Date().toISOString(),
    })
    .eq('id', true)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Settings not saved — platform admin required' }
  return { success: true }
}

/** Whether going past a plan's limit on people is refused. Off until set. */
export async function getPeopleLimitEnabledDal(supabase: DbClient): Promise<boolean> {
  const { data } = await untyped(supabase)
    .from('platform_settings')
    .select('people_limit_enabled')
    .maybeSingle()
  return (data as { people_limit_enabled?: boolean } | null)?.people_limit_enabled === true
}

/** Platform admins only (RLS on platform_settings). */
export async function setPeopleLimitEnabledDal(
  supabase: DbClient,
  enabled: boolean,
  updatedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('platform_settings')
    .update({
      people_limit_enabled: enabled,
      updated_by: updatedBy,
      updated_at: new Date().toISOString(),
    })
    .eq('id', true)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length)
    return { success: false, error: 'Settings not saved — platform admin required' }
  return { success: true }
}
