'use server'

import {
  createNoInputAuthenticatedAction,
  createValidatedAction,
} from '@/actions/utils/action-helpers'
import {
  deletePushSubscriptionDal,
  deliverPushDal,
  getPushEnabledDal,
  savePushSubscriptionDal,
} from '@/dal/push'
import { UserFacingError } from '@/lib/errors'
import { canSendPush, pushServiceFrom } from '@/lib/utils/push'
import { pushEndpointSchema, pushSubscriptionSchema } from '@/lib/validations/push'

/**
 * Phone notifications for the signed-in person's own devices (Phase 27.3).
 * The database ties every row to the caller; nobody manages another
 * person's devices.
 */
export const savePushSubscription = createValidatedAction(
  pushSubscriptionSchema,
  async (supabase, _actor, input) => {
    if (!canSendPush(await getPushEnabledDal(supabase), pushServiceFrom(process.env))) {
      throw new UserFacingError('Phone notifications are not turned on for this site yet')
    }
    const result = await savePushSubscriptionDal(supabase, input)
    if (!result.success)
      throw new UserFacingError('Could not turn notifications on. Please try again.')
  }
)

/** Turning it off on this device, and on sign-out. */
export const removePushSubscription = createValidatedAction(
  pushEndpointSchema,
  async (supabase, _actor, input) => {
    const result = await deletePushSubscriptionDal(supabase, input.endpoint)
    if (!result.success)
      throw new UserFacingError('Could not turn notifications off. Please try again.')
  }
)

/** "Send a test": one notification to the caller's own devices. */
export const sendTestPush = createNoInputAuthenticatedAction(async (_supabase, actor) => {
  const personId = actor.personId
  const reached = await deliverPushDal([
    {
      person_id: personId,
      title: 'Notifications are on',
      body: 'This is a test. News from your chapter will arrive like this.',
      href: '/',
    },
  ])
  if (reached === 0) {
    throw new UserFacingError(
      'The test could not be sent to this device. Turn it off and on again.'
    )
  }
  return { reached }
})
