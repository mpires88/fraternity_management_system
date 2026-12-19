import type { DbClient } from '@/dal/types'
import { dateInTimeZone } from '@/lib/utils/dates'

/**
 * PostgREST `.or()` filter for "holds the position now": no end date, or an
 * end date still ahead — an outgoing officer keeps access through the handover
 * period (`general.handover_days`). `term_end` is the first day WITHOUT access.
 * Keep in step with the SQL helpers (`pa.term_end IS NULL OR pa.term_end >
 * CURRENT_DATE` — the database's date is UTC, so the two can differ by a few
 * hours on the last evening).
 */
export function currentHolderFilter(today: string = dateInTimeZone()): string {
  return `term_end.is.null,term_end.gt.${today}`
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
  const { data } = await supabase
    .from('position_assignments')
    .select('positions!inner(system_position_roles(is_rush_chair, is_treasurer, is_house_manager))')
    .eq('person_id', personId)
    .eq('group_id', groupId)
    .or(currentHolderFilter())

  if (!data) return []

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
  const { data } = await supabase
    .from('position_assignments')
    .select('person_id, positions!inner(system_position_roles!inner(is_treasurer))')
    .eq('group_id', groupId)
    .or(currentHolderFilter())
    .eq('positions.system_position_roles.is_treasurer', true)
  return [...new Set((data ?? []).map((row) => row.person_id))]
}

/** Current holders of positions whose system role carries is_house_manager. */
export async function getHouseManagerPersonIdsDal(
  supabase: DbClient,
  groupId: string
): Promise<string[]> {
  const { data } = await supabase
    .from('position_assignments')
    .select('person_id, positions!inner(system_position_roles!inner(is_house_manager))')
    .eq('group_id', groupId)
    .or(currentHolderFilter())
    .eq('positions.system_position_roles.is_house_manager', true)
  return [...new Set((data ?? []).map((row) => row.person_id))]
}

/** Current holders of a group's positions (see currentHolderFilter). */
export async function getActivePositionHoldersDal(
  supabase: DbClient,
  groupId: string
): Promise<PositionHolder[]> {
  const { data } = await supabase
    .from('position_assignments')
    .select(
      'position_id, person_id, is_acting, persons!position_assignments_person_id_fkey(full_name)'
    )
    .eq('group_id', groupId)
    .or(currentHolderFilter())

  return (data ?? []).map((row) => ({
    position_id: row.position_id,
    person_id: row.person_id,
    person_name: (row.persons as { full_name: string } | null)?.full_name ?? 'Unknown',
    is_acting: row.is_acting ?? false,
  }))
}

/** Whether the person holds any position in the group right now. */
export async function holdsCurrentPositionDal(
  supabase: DbClient,
  personId: string,
  groupId: string
): Promise<boolean> {
  const { data } = await supabase
    .from('position_assignments')
    .select('id')
    .eq('person_id', personId)
    .eq('group_id', groupId)
    .or(currentHolderFilter())
    .limit(1)
  return (data?.length ?? 0) > 0
}
