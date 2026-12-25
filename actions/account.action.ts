'use server'

import {
  createNoInputAuthenticatedAction,
  createValidatedAction,
} from '@/actions/utils/action-helpers'
import {
  endMyOtherSessionsDal,
  endMySessionDal,
  isPasswordCorrectDal,
  setPasswordDal,
  setSignInEmailDal,
  signInDal,
} from '@/dal/account'
import { UserFacingError } from '@/lib/errors'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import {
  changePasswordSchema,
  changeSignInEmailSchema,
  endSessionSchema,
} from '@/lib/validations/member'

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

/**
 * A signed-in person changes their password, proving the current one
 * first. The auth server ends every session the account has when a
 * password is set this way, so this device is signed straight back in with
 * the new one: other devices are signed out, this one stays.
 */
export const changePassword = createValidatedAction(
  changePasswordSchema,
  async (supabase, actor, input) => {
    const email = actor.user.email
    if (!email) throw new UserFacingError('Your account has no password to change.')
    if (!(await isPasswordCorrectDal(email, input.currentPassword))) {
      throw new UserFacingError('Your current password is not right.')
    }
    if (input.newPassword === input.currentPassword) {
      throw new UserFacingError('That is the password you already have.')
    }
    if (!(await setPasswordDal(createServiceRoleClient(), actor.user.id, input.newPassword))) {
      throw new UserFacingError('Your password could not be changed. Please try again.')
    }
    if (!(await signInDal(supabase, email, input.newPassword))) {
      throw new UserFacingError('Your password was changed. Sign in again with the new one.')
    }
    return { changed: true }
  },
  { revalidatePaths: ['/my-settings'] }
)

/** Signs one of the person's other devices out. */
export const signOutDevice = createValidatedAction(
  endSessionSchema,
  async (supabase, _actor, input) => {
    if (!(await endMySessionDal(supabase, input.sessionId))) {
      throw new UserFacingError('That device could not be signed out. It may already be.')
    }
    return { ended: true }
  },
  { revalidatePaths: ['/my-settings'] }
)

/** Signs the person out on every device but this one. */
export const signOutOtherDevices = createNoInputAuthenticatedAction(
  async (supabase) => ({ signedOut: await endMyOtherSessionsDal(supabase) }),
  { revalidatePaths: ['/my-settings'] }
)
