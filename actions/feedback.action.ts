'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import { submitFeedbackDal, updateFeedbackDal } from '@/dal/feedback'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { submitFeedbackSchema, updateFeedbackSchema } from '@/lib/validations/feedback'

/**
 * Any signed-in member sends a note to the platform admin. The database
 * records the group only if the sender belongs to it, takes their roles
 * from its own tables and limits how many one person sends in a day.
 */
export const submitFeedback = createValidatedAction(
  submitFeedbackSchema,
  async (supabase, _actor, input) => {
    await submitFeedbackDal(supabase, {
      kind: input.kind,
      message: input.message,
      groupId: input.groupId ?? null,
      pagePath: input.pagePath ?? null,
      userAgent: input.userAgent ?? null,
    })
  }
)

/** The platform admin tracks a note: its status and their own notes. */
export const updateFeedback = createValidatedAction(
  updateFeedbackSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    await updateFeedbackDal(supabase, input.id, input.status, input.notes?.trim() || null)
  },
  { revalidatePaths: ['/platform-admin/feedback'] }
)
