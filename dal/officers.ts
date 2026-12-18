import type { DbClient } from '@/dal/types'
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
 * Works for the group's own members and, through the `*_oversight_select`
 * policies, for an overseer with `can_view_leadership`.
 */
export async function getOfficerRosterDal(
  supabase: DbClient,
  groupId: string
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

  let holders: OfficerHolder[] = []
  if (term) {
    const { data } = await supabase
      .from('position_assignments')
      .select(
        'position_id, person_id, is_acting, persons!position_assignments_person_id_fkey(full_name, profile_photo, school_email)'
      )
      .eq('group_id', groupId)
      .eq('term_id', term.id)
    holders = (data ?? []).map((row) => {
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
      }
    })
  }

  return {
    term,
    activeTermName: activeTerm && !term?.isActive ? activeTerm.name : null,
    sections: buildOfficerSections(positions, holders),
  }
}
