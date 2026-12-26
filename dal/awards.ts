import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import type { Award, AwardOffice, AwardSource, AwardType } from '@/lib/utils/awards'
import type { GiveAwardInput, SaveAwardTypeInput } from '@/lib/validations/award'

// The award tables and positions.can_give_awards are not in the generated
// types until `npm run types:db` is re-run.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

type AwardRow = {
  id: string
  award_type_id: string
  person_id: string | null
  year: number
  note: string | null
  award_types: { name: string; source: AwardSource } | null
  persons: { full_name: string } | null
}

const AWARD_COLUMNS =
  'id, award_type_id, person_id, year, note, award_types(name, source), persons!awards_person_id_fkey(full_name)'

const toAward = (r: AwardRow): Award => ({
  id: r.id,
  award_type_id: r.award_type_id,
  name: r.award_types?.name ?? 'Award',
  source: r.award_types?.source ?? 'chapter',
  person_id: r.person_id,
  person_name: r.persons?.full_name ?? null,
  year: r.year,
  note: r.note,
})

/** May the caller give awards in this group? (admin, presiding officer, or a chosen office) */
export async function canGiveAwardsDal(supabase: DbClient, groupId: string): Promise<boolean> {
  const { data } = await untyped(supabase).rpc('get_my_award_group_ids')
  return ((data ?? []) as unknown[]).some(
    (g) =>
      g === groupId ||
      (g as { get_my_award_group_ids?: string })?.get_my_award_group_ids === groupId
  )
}

export async function getAwardTypesDal(supabase: DbClient, groupId: string): Promise<AwardType[]> {
  const { data } = await untyped(supabase)
    .from('award_types')
    .select('id, name, source, description, archived_at')
    .eq('group_id', groupId)
    .order('name')
  return ((data ?? []) as (Omit<AwardType, 'archived'> & { archived_at: string | null })[]).map(
    ({ archived_at, ...t }) => ({ ...t, archived: archived_at !== null })
  )
}

/** Every award the group has recorded. */
export async function getAwardsDal(supabase: DbClient, groupId: string): Promise<Award[]> {
  const { data } = await untyped(supabase)
    .from('awards')
    .select(AWARD_COLUMNS)
    .eq('group_id', groupId)
  return ((data ?? []) as unknown as AwardRow[]).map(toAward)
}

/** One person's awards in this group. */
export async function getPersonAwardsDal(
  supabase: DbClient,
  groupId: string,
  personId: string
): Promise<Award[]> {
  const { data } = await untyped(supabase)
    .from('awards')
    .select(AWARD_COLUMNS)
    .eq('group_id', groupId)
    .eq('person_id', personId)
  return ((data ?? []) as unknown as AwardRow[]).map(toAward)
}

export async function saveAwardTypeDal(
  supabase: DbClient,
  groupId: string,
  input: SaveAwardTypeInput
): Promise<MutationResult<void>> {
  const fields = {
    name: input.name,
    source: input.source,
    description: input.description || null,
  }
  const table = untyped(supabase).from('award_types')
  const { data, error } = input.id
    ? await table.update(fields).eq('id', input.id).eq('group_id', groupId).select('id')
    : await table.insert({ ...fields, group_id: groupId }).select('id')
  if (error) {
    return {
      success: false,
      error: error.code === '23505' ? 'There is already an award with that name.' : error.message,
    }
  }
  if (!data?.length) return { success: false, error: 'The award name could not be saved' }
  return { success: true }
}

export async function setAwardTypeArchivedDal(
  supabase: DbClient,
  groupId: string,
  id: string,
  archived: boolean
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('award_types')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', id)
    .eq('group_id', groupId)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'The award name could not be changed' }
  return { success: true }
}

export async function giveAwardDal(
  supabase: DbClient,
  groupId: string,
  input: GiveAwardInput,
  recordedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('awards')
    .insert({
      group_id: groupId,
      award_type_id: input.award_type_id,
      person_id: input.person_id,
      year: input.year,
      note: input.note || null,
      recorded_by: recordedBy,
    })
    .select('id')
  if (error) {
    return {
      success: false,
      error:
        error.code === '23505'
          ? 'That award is already recorded for them in that year.'
          : error.message,
    }
  }
  if (!data?.length) return { success: false, error: 'The award could not be recorded' }
  return { success: true }
}

export async function removeAwardDal(
  supabase: DbClient,
  groupId: string,
  id: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('awards')
    .delete()
    .eq('id', id)
    .eq('group_id', groupId)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'The award could not be removed' }
  return { success: true }
}

/** The group's offices and whether each may give awards. */
export async function getAwardOfficesDal(
  supabase: DbClient,
  groupId: string
): Promise<AwardOffice[]> {
  const { data } = await untyped(supabase)
    .from('positions')
    .select('*')
    .eq('group_id', groupId)
    .order('title')
  return ((data ?? []) as Record<string, unknown>[])
    .filter((p) => !p.archived_at)
    .map((p) => ({
      id: p.id as string,
      title: p.title as string,
      presiding: p.is_presiding_officer === true,
      can_give_awards: p.can_give_awards === true,
    }))
}

/** Switches the chosen offices on and every other office of the group off. Admins only (RLS). */
export async function setAwardOfficesDal(
  supabase: DbClient,
  groupId: string,
  positionIds: string[]
): Promise<MutationResult<void>> {
  const table = () => untyped(supabase).from('positions')
  const off = await table()
    .update({ can_give_awards: false })
    .eq('group_id', groupId)
    .eq('can_give_awards', true)
    .not('id', 'in', `(${positionIds.join(',') || '00000000-0000-0000-0000-000000000000'})`)
  if (off.error) return { success: false, error: off.error.message }
  if (positionIds.length === 0) return { success: true }
  const on = await table()
    .update({ can_give_awards: true })
    .eq('group_id', groupId)
    .in('id', positionIds)
    .select('id')
  if (on.error) return { success: false, error: on.error.message }
  if ((on.data?.length ?? 0) !== positionIds.length)
    return { success: false, error: 'Not every office could be changed' }
  return { success: true }
}
