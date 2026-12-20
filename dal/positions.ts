import type { DbClient } from '@/dal/types'
import { dateInTimeZone } from '@/lib/utils/dates'
import { mayHoldOffice, type OfficeStanding } from '@/lib/utils/officers'
import { groupOwnTimeZone } from '@/lib/utils/settings'

/**
 * PostgREST `.or()` filter for "holds the position now": no end date, or an
 * end date still ahead — an outgoing officer keeps access through the handover
 * period (`general.handover_days`). `term_end` is the first day WITHOUT access.
 * `today` is the date in the group's own time zone (`groupTodayDal`), the same
 * day the SQL helpers use (`pa.term_end IS NULL OR pa.term_end >
 * group_today(pa.group_id)`), so access ends at the group's midnight on both
 * sides.
 */
export function currentHolderFilter(today: string): string {
  return `term_end.is.null,term_end.gt.${today}`
}

/** Today's date (YYYY-MM-DD) where the group is — its `general.time_zone`. */
export async function groupTodayDal(supabase: DbClient, groupId: string): Promise<string> {
  const { data } = await supabase.from('groups').select('settings').eq('id', groupId).maybeSingle()
  return dateInTimeZone(new Date(), groupOwnTimeZone(data?.settings))
}

/**
 * Whether the person's standing in the group lets a position count: a status
 * that forbids holding office (alumni, suspended, …) makes an open assignment
 * give nothing. See `mayHoldOffice`.
 */
async function mayHoldOfficeDal(
  supabase: DbClient,
  personId: string,
  groupId: string
): Promise<boolean> {
  const { data } = await supabase
    .from('group_memberships')
    .select('status_definitions(slug, override_can_hold_office)')
    .eq('person_id', personId)
    .eq('group_id', groupId)
    .is('ended_at', null)
  return mayHoldOffice((data ?? []).map((row) => row.status_definitions as OfficeStanding))
}

export type SystemRoleFlags = {
  is_rush_chair: boolean
  is_treasurer: boolean
  is_house_manager: boolean
}

/**
 * Returns the system_position_roles flags for a person's active position
 * assignments in a group. Used to resolve module-level permissions (9.2).
 */
export async function getActiveSystemRolesForPersonDal(
  supabase: DbClient,
  personId: string,
  groupId: string
): Promise<SystemRoleFlags[]> {
  const today = await groupTodayDal(supabase, groupId)
  const [{ data }, eligible] = await Promise.all([
    supabase
      .from('position_assignments')
      .select(
        'positions!inner(system_position_roles(is_rush_chair, is_treasurer, is_house_manager))'
      )
      .eq('person_id', personId)
      .eq('group_id', groupId)
      .or(currentHolderFilter(today)),
    mayHoldOfficeDal(supabase, personId, groupId),
  ])

  if (!data || !eligible) return []

  return data
    .map((row) => {
      const pos = row.positions as unknown as {
        system_position_roles: SystemRoleFlags | null
      }
      return pos?.system_position_roles ?? null
    })
    .filter((r): r is SystemRoleFlags => r !== null)
}

export type PositionRow = {
  id: string
  title: string
  slug: string | null
  type: string | null
  has_budget: boolean
  max_holders: number | null
  display_order: number | null
}

export type PositionHolder = {
  position_id: string
  person_id: string
  person_name: string
  is_acting: boolean
}

export async function getPositionsForGroupDal(
  supabase: DbClient,
  groupId: string
): Promise<PositionRow[]> {
  const { data } = await supabase
    .from('positions')
    .select('id, title, slug, type, has_budget, max_holders, display_order')
    .eq('group_id', groupId)
    .order('display_order', { ascending: true })
  return (data ?? []) as PositionRow[]
}

/** Positions flagged has_budget — each holder submits a budget proposal. */
export async function getBudgetedPositionsDal(
  supabase: DbClient,
  groupId: string
): Promise<PositionRow[]> {
  const { data } = await supabase
    .from('positions')
    .select('id, title, slug, type, has_budget, max_holders, display_order')
    .eq('group_id', groupId)
    .eq('has_budget', true)
    .order('display_order', { ascending: true })
  return (data ?? []) as PositionRow[]
}

/**
 * Current holders of positions whose system role carries is_treasurer —
 * the notification audience for budget/reimbursement events. One query,
 * not a per-member role scan.
 */
export async function getTreasurerPersonIdsDal(
  supabase: DbClient,
  groupId: string
): Promise<string[]> {
  const today = await groupTodayDal(supabase, groupId)
  const { data } = await supabase
    .from('position_assignments')
    .select('person_id, positions!inner(system_position_roles!inner(is_treasurer))')
    .eq('group_id', groupId)
    .or(currentHolderFilter(today))
    .eq('positions.system_position_roles.is_treasurer', true)
  return [...new Set((data ?? []).map((row) => row.person_id))]
}

/** Current holders of positions whose system role carries is_house_manager. */
export async function getHouseManagerPersonIdsDal(
  supabase: DbClient,
  groupId: string
): Promise<string[]> {
  const today = await groupTodayDal(supabase, groupId)
  const { data } = await supabase
    .from('position_assignments')
    .select('person_id, positions!inner(system_position_roles!inner(is_house_manager))')
    .eq('group_id', groupId)
    .or(currentHolderFilter(today))
    .eq('positions.system_position_roles.is_house_manager', true)
  return [...new Set((data ?? []).map((row) => row.person_id))]
}

/** Current holders of a group's positions (see currentHolderFilter). */
export async function getActivePositionHoldersDal(
  supabase: DbClient,
  groupId: string
): Promise<PositionHolder[]> {
  const today = await groupTodayDal(supabase, groupId)
  const { data } = await supabase
    .from('position_assignments')
    .select(
      'position_id, person_id, is_acting, persons!position_assignments_person_id_fkey(full_name)'
    )
    .eq('group_id', groupId)
    .or(currentHolderFilter(today))

  return (data ?? []).map((row) => ({
    position_id: row.position_id,
    person_id: row.person_id,
    person_name: (row.persons as { full_name: string } | null)?.full_name ?? 'Unknown',
    is_acting: row.is_acting ?? false,
  }))
}

/** Whether the person holds any position in the group right now, in a
 * standing that lets it count. */
export async function holdsCurrentPositionDal(
  supabase: DbClient,
  personId: string,
  groupId: string
): Promise<boolean> {
  const today = await groupTodayDal(supabase, groupId)
  const [{ data }, eligible] = await Promise.all([
    supabase
      .from('position_assignments')
      .select('id')
      .eq('person_id', personId)
      .eq('group_id', groupId)
      .or(currentHolderFilter(today))
      .limit(1),
    mayHoldOfficeDal(supabase, personId, groupId),
  ])
  return eligible && (data?.length ?? 0) > 0
}
