'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { canWriteTransitionNoteDal, saveTransitionNoteDal } from '@/dal/transition-notes'
import { UserFacingError } from '@/lib/errors'
import { saveTransitionNoteSchema } from '@/lib/validations/transition-note'

/**
 * Saves an officer's transition note (Phase 26.3). Only someone who holds
 * the office for that term may write it, and only until their access ends
 * (the end of the handover period). RLS enforces the same.
 */
export const saveTransitionNote = createValidatedOrgAction(
  saveTransitionNoteSchema,
  async (supabase, _actor, groupId, input) => {
    if (!(await canWriteTransitionNoteDal(supabase, input.position_id, input.term_id))) {
      throw new UserFacingError(
        'This note can no longer be changed. Only the holder of the office can write it, until the handover period ends.'
      )
    }
    const result = await saveTransitionNoteDal(supabase, groupId, input)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/officers'] }
)
