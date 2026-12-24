import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import type { TransitionNote, TransitionOffice } from '@/lib/utils/transition-notes'
import type { SaveTransitionNoteInput } from '@/lib/validations/transition-note'

// Not in the generated types until `npm run types:db` is re-run.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/** The offices whose notes the caller may read, and the term they may write for. */
export async function getMyTransitionOfficesDal(
  supabase: DbClient,
  groupId: string
): Promise<TransitionOffice[]> {
  const { data } = await untyped(supabase).rpc('get_my_transition_offices', {
    p_group_id: groupId,
  })
  return (data ?? []) as TransitionOffice[]
}

type NoteRow = {
  id: string
  position_id: string
  term_id: string
  body: string
  updated_at: string
  terms: { name: string; starts_on: string } | null
  persons: { full_name: string } | null
}

/** Every note the caller may read in the group (RLS: admins and holders, past or present). */
export async function getTransitionNotesDal(
  supabase: DbClient,
  groupId: string
): Promise<TransitionNote[]> {
  const { data } = await untyped(supabase)
    .from('office_transition_notes')
    .select(
      'id, position_id, term_id, body, updated_at, terms(name, starts_on), persons!office_transition_notes_updated_by_fkey(full_name)'
    )
    .eq('group_id', groupId)
  return ((data ?? []) as unknown as NoteRow[]).map((r) => ({
    id: r.id,
    position_id: r.position_id,
    term_id: r.term_id,
    term_name: r.terms?.name ?? '',
    term_starts_on: r.terms?.starts_on ?? '',
    body: r.body,
    updated_at: r.updated_at,
    updated_by_name: r.persons?.full_name ?? null,
  }))
}

/** May the caller write this office's note for this term right now? */
export async function canWriteTransitionNoteDal(
  supabase: DbClient,
  positionId: string,
  termId: string
): Promise<boolean> {
  const { data } = await untyped(supabase).rpc('can_write_transition_note', {
    p_position_id: positionId,
    p_term_id: termId,
  })
  return data === true
}

/** Saves the one note for an office and term. Two holders of an office share it. */
export async function saveTransitionNoteDal(
  supabase: DbClient,
  groupId: string,
  input: SaveTransitionNoteInput
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('office_transition_notes')
    .upsert(
      {
        group_id: groupId,
        position_id: input.position_id,
        term_id: input.term_id,
        body: input.body,
      },
      { onConflict: 'position_id,term_id' }
    )
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'The note could not be saved' }
  return { success: true }
}
