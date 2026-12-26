import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import type {
  GroupSubscription,
  GroupSubscriptionRow,
  SubscriptionPayment,
  SubscriptionPlan,
} from '@/lib/utils/subscription'
import type { PlanInput, SetSubscriptionInput } from '@/lib/validations/subscription'

// Phase 28.1 tables and functions are not in the generated types until
// `npm run types:db` is re-run after the migration is pushed.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

const PLAN_COLUMNS =
  'id, name, description, applies_to, price_per_member_cents, minimum_cents, flat_price_cents, yearly_months, features, is_active, sort_order'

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
