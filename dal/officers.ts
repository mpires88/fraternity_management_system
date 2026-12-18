import type { DbClient } from '@/dal/types'
import { dateInTimeZone } from '@/lib/utils/dates'
import {
  buildOfficerSections,
  type OfficerHolder,
  type OfficerPosition,
  type OfficerSection,
} from '@/lib/utils/officers'

export type OfficerRoster = {
  /** The term the holders belong to; null when no officers were ever entered. */
  term: { id: string; name: string; isActive: boolean } | null
  /** The group's active term, when it is not the one shown. */
  activeTermName: string | null
  sections: OfficerSection[]
}

/**
 * A group's officers (PLAN 18.5): the holders for the ACTIVE term, or — when
 * that term has none entered — for the most recent term that has. Assignments
 * are per term (`term_id`); `term_end IS NULL` does not mean "current" (every
 * imported historical assignment has it null).
 *
 * Outgoing officers still inside the handover period are listed too, marked
 * `outgoing_until`.
 *
 * Works for the group's own members and, through the `*_oversight_select`
 * policies, for an overseer with `can_view_leadership`.
 */
export async function getOfficerRosterDal(
  supabase: DbClient,
  groupId: string,
  today: string = dateInTimeZone()
): Promise<OfficerRoster> {
  const [positionsRes, activeTermRes] = await Promise.all([
    supabase.from('positions').select('id, title, type, display_order').eq('group_id', groupId),
    supabase
      .from('terms')
      .select('id, name')
      .eq('group_id', groupId)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle(),
  ])
  const positions = (positionsRes.data ?? []) as OfficerPosition[]
  const activeTerm = activeTermRes.data

  let term: OfficerRoster['term'] = null
  if (activeTerm) {
    const { count } = await supabase
      .from('position_assignments')
      .select('id', { count: 'exact', head: true })
      .eq('group_id', groupId)
      .eq('term_id', activeTerm.id)
    if (count && count > 0) term = { id: activeTerm.id, name: activeTerm.name, isActive: true }
  }
  if (!term) {
    const { data: latest } = await supabase
      .from('position_assignments')
      .select('term_id, terms!inner(name, starts_on)')
      .eq('group_id', groupId)
      .order('terms(starts_on)', { ascending: false })
      .limit(1)
      .maybeSingle()
    const latestTerm = latest?.terms as { name: string } | null | undefined
    if (latest && latestTerm) {
      term = { id: latest.term_id, name: latestTerm.name, isActive: false }
    }
  }

  const SELECT =
    'position_id, person_id, is_acting, term_end, persons!position_assignments_person_id_fkey(full_name, profile_photo, school_email)'
  type Row = {
    position_id: string
    person_id: string
    is_acting: boolean | null
    term_end: string | null
    persons: unknown
  }
  const toHolder = (row: Row, outgoing: boolean): OfficerHolder => {
    const person = row.persons as {
      full_name: string
      profile_photo: string | null
      school_email: string | null
    } | null
    return {
      position_id: row.position_id,
      person_id: row.person_id,
      full_name: person?.full_name ?? 'Unknown',
      profile_photo: person?.profile_photo ?? null,
      email: person?.school_email ?? null,
      is_acting: row.is_acting ?? false,
      outgoing_until: outgoing ? row.term_end : null,
    }
  }

  let holders: OfficerHolder[] = []
  if (term) {
    const { data } = await supabase
      .from('position_assignments')
      .select(SELECT)
      .eq('group_id', groupId)
      .eq('term_id', term.id)
    holders = ((data ?? []) as Row[])
      // In the active term, someone replaced mid-term is no longer the holder;
      // a past term is shown as it stood
      .filter((row) => !term.isActive || !row.term_end || row.term_end > today)
      .map((row) => toHolder(row, false))
  }

  // Outgoing officers still inside the handover period (`general.handover_days`)
  let outgoingQuery = supabase
    .from('position_assignments')
    .select(SELECT)
    .eq('group_id', groupId)
    .gt('term_end', today)
  if (term) outgoingQuery = outgoingQuery.neq('term_id', term.id)
  const { data: outgoing } = await outgoingQuery
  const current = new Set(holders.map((h) => `${h.position_id}:${h.person_id}`))
  for (const row of (outgoing ?? []) as Row[]) {
    // Re-elected to the same position: they are simply the holder
    if (!current.has(`${row.position_id}:${row.person_id}`)) holders.push(toHolder(row, true))
  }

  return {
    term,
    activeTermName: activeTerm && !term?.isActive ? activeTerm.name : null,
    sections: buildOfficerSections(positions, holders),
  }
}
