import type { SupabaseClient } from '@supabase/supabase-js'
import type { DbClient, MutationResult } from '@/dal/types'
import { type CampusActivity, sortActivities } from '@/lib/utils/campus-activities'
import type { SaveCampusActivityInput } from '@/lib/validations/campus-activity'

// person_activities is not in the generated types until `npm run types:db` is re-run.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

const COLUMNS = 'id, organization, role, started_on, ended_on'

/** A person's campus involvement, current first. RLS: anyone who can see the person. */
export async function getPersonActivitiesDal(
  supabase: DbClient,
  personId: string
): Promise<CampusActivity[]> {
  const { data } = await untyped(supabase)
    .from('person_activities')
    .select(COLUMNS)
    .eq('person_id', personId)
  return sortActivities((data ?? []) as CampusActivity[])
}

/** Adds an entry for the person, or changes one of theirs. */
export async function savePersonActivityDal(
  supabase: DbClient,
  personId: string,
  input: SaveCampusActivityInput
): Promise<MutationResult<void>> {
  const fields = {
    organization: input.organization,
    role: input.role || null,
    started_on: input.started_on,
    ended_on: input.ended_on,
  }
  const table = untyped(supabase).from('person_activities')
  const { data, error } = input.id
    ? await table.update(fields).eq('id', input.id).eq('person_id', personId).select('id')
    : await table.insert({ ...fields, person_id: personId }).select('id')
  if (error) return { success: false, error: error.message }
  // RLS matches 0 rows silently: never report a save that did not happen
  if (!data?.length) return { success: false, error: 'This entry could not be saved' }
  return { success: true }
}

export async function deletePersonActivityDal(
  supabase: DbClient,
  personId: string,
  id: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('person_activities')
    .delete()
    .eq('id', id)
    .eq('person_id', personId)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) return { success: false, error: 'This entry could not be removed' }
  return { success: true }
}
