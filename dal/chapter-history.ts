import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import type { PastOfficer } from '@/lib/utils/chapter-history'

type Row = {
  id: string
  term_id: string
  position_id: string
  person_id: string
  is_acting: boolean | null
  terms: { name: string; starts_on: string; ends_on: string } | null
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
      'id, term_id, position_id, person_id, is_acting, terms!inner(name, starts_on, ends_on), positions!inner(title, display_order), persons!position_assignments_person_id_fkey(full_name)'
    )
    .eq('group_id', groupId)
  return ((data ?? []) as unknown as Row[])
    .filter((r) => r.terms && r.positions)
    .map((r) => ({
      assignment_id: r.id,
      term_ends_on: r.terms?.ends_on ?? '',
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

// The functions of migration 20261225000005 are not in the generated
// types until `npm run types:db` is re-run.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

export type HistoryOptions = {
  /** terms that are over, newest first */
  terms: { id: string; name: string }[]
  /** the group's kinds of term ("Fall", "Spring") */
  definitions: { id: string; name: string }[]
  offices: { id: string; title: string }[]
}

/** Admins of the group and platform admins may add officers of earlier semesters. */
export async function canEditHistoryDal(supabase: DbClient, groupId: string): Promise<boolean> {
  const { data } = await untyped(supabase).rpc('can_edit_group_history', { p_group_id: groupId })
  return data === true
}

/** What the "add past officers" window offers. */
export async function getHistoryOptionsDal(
  supabase: DbClient,
  groupId: string,
  today: string
): Promise<HistoryOptions> {
  const [terms, definitions, offices] = await Promise.all([
    supabase
      .from('terms')
      .select('id, name')
      .eq('group_id', groupId)
      .lt('ends_on', today)
      .order('starts_on', { ascending: false }),
    supabase.from('term_definitions').select('id, name').eq('group_id', groupId).order('ordinal'),
    supabase
      .from('positions')
      .select('id, title')
      .eq('group_id', groupId)
      .order('display_order')
      .order('title'),
  ])
  return {
    terms: terms.data ?? [],
    definitions: definitions.data ?? [],
    offices: offices.data ?? [],
  }
}

/** Finds or creates a term that is over. The database's wording is written for people. */
export async function addPastTermDal(
  supabase: DbClient,
  groupId: string,
  definitionId: string,
  year: number
): Promise<MutationResult<string>> {
  const { data, error } = await untyped(supabase).rpc('add_past_term', {
    p_group_id: groupId,
    p_definition_id: definitionId,
    p_year: year,
  })
  if (error || !data) return { success: false, error: error?.message ?? 'Term not added' }
  return { success: true, data: data as string }
}

export async function addPastOfficerDal(
  supabase: DbClient,
  groupId: string,
  input: { term_id: string; position_id: string; person_id: string }
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase).rpc('add_past_officer', {
    p_group_id: groupId,
    p_term_id: input.term_id,
    p_position_id: input.position_id,
    p_person_id: input.person_id,
  })
  if (error || !data) return { success: false, error: error?.message ?? 'Officer not added' }
  return { success: true }
}

export async function removePastOfficerDal(
  supabase: DbClient,
  assignmentId: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase).rpc('remove_past_officer', {
    p_assignment_id: assignmentId,
  })
  if (error || data !== true) {
    return { success: false, error: error?.message ?? 'Officer not removed' }
  }
  return { success: true }
}
