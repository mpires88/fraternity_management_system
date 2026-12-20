/**
 * DAL Types
 *
 * Central type definitions for the Data Access Layer.
 * All DAL functions receive DbClient as their first parameter.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

export type { Database } from '@/lib/supabase/types'

/** Typed Supabase client — first param of every DAL function. */
export type DbClient = SupabaseClient<Database>

/**
 * For columns added by a migration that is not in the generated types yet
 * (`organizations.code`, migration 20261220000002). Same client, no column
 * checking. TODO: drop the callers' use of this once `npm run types:db` has
 * been re-run after the push.
 */
export const untypedClient = (supabase: DbClient) => supabase as unknown as SupabaseClient

/**
 * Standard result for DAL operations.
 */
export interface DalResult<T = void> {
  success: boolean
  data?: T
  error?: string
}

/**
 * Discriminated union result for DAL mutations.
 * Prefer this for stricter type narrowing.
 */
export type MutationResult<T> = T extends void
  ? { success: true } | { success: false; error: string }
  : { success: true; data: T } | { success: false; error: string }
