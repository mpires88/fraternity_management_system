import type { DbClient } from '@/dal/types'
import type { PastOfficer } from '@/lib/utils/chapter-history'

type Row = {
  term_id: string
  position_id: string
  person_id: string
  is_acting: boolean | null
  terms: { name: string; starts_on: string } | null
  positions: { title: string; display_order: number | null } | null
  persons: { full_name: string } | null
}

/** Every officer assignment the group has on record, all terms. Open to the group's members (RLS). */
export async function getPastOfficersDal(
  supabase: DbClient,
  groupId: string
): Promise<PastOfficer[]> {
  const { data } = await supabase
    .from('position_assignments')
    .select(
      'term_id, position_id, person_id, is_acting, terms!inner(name, starts_on), positions!inner(title, display_order), persons!position_assignments_person_id_fkey(full_name)'
    )
    .eq('group_id', groupId)
  return ((data ?? []) as unknown as Row[])
    .filter((r) => r.terms && r.positions)
    .map((r) => ({
      term_id: r.term_id,
      term_name: r.terms?.name ?? '',
      term_starts_on: r.terms?.starts_on ?? '',
      position_id: r.position_id,
      title: r.positions?.title ?? '',
      display_order: r.positions?.display_order ?? null,
      person_id: r.person_id,
      full_name: r.persons?.full_name ?? 'Unknown',
      is_acting: r.is_acting ?? false,
    }))
}
