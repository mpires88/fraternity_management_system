'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import { isPasswordCorrectDal, setSignInEmailDal } from '@/dal/account'
import { UserFacingError } from '@/lib/errors'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { changeSignInEmailSchema } from '@/lib/validations/member'

/**
 * A signed-in person changes the email they sign in with, for when they
 * can no longer get into the old one. They prove it is them with their
 * password, so no email goes to an address they cannot read.
 */
export const changeSignInEmail = createValidatedAction(
  changeSignInEmailSchema,
  async (_supabase, actor, input) => {
    const current = actor.user.email
    if (!current) throw new UserFacingError('Your account has no sign-in email to change.')
    const next = input.newEmail.toLowerCase()
    if (next === current.toLowerCase()) {
      throw new UserFacingError('That is already the email you sign in with.')
    }
    if (!(await isPasswordCorrectDal(current, input.password))) {
      throw new UserFacingError('That password is not right.')
    }
    const problem = await setSignInEmailDal(createServiceRoleClient(), actor.user.id, next)
    if (problem) throw new UserFacingError(problem)
    return { email: next }
  },
  { revalidatePaths: ['/my-settings'] }
)
