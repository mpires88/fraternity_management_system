'use server'

import { createValidatedAction, createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { savePlanDal, setBillingContactDal, setGroupSubscriptionDal } from '@/dal/subscriptions'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import {
  billingContactSchema,
  planSchema,
  setSubscriptionSchema,
} from '@/lib/validations/subscription'

/** Platform admins add a plan or change one. */
export const savePlan = createValidatedAction(
  planSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await savePlanDal(supabase, input)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/platform-admin/subscriptions'] }
)

/** Platform admins put a group on a plan, or change its standing and dates. */
export const setGroupSubscription = createValidatedAction(
  setSubscriptionSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await setGroupSubscriptionDal(supabase, input)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/platform-admin/subscriptions'] }
)

/** A group's admins say who gets the bill for the group they are in. */
export const setBillingContact = createValidatedOrgAction(
  billingContactSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(
      supabase,
      groupId,
      "Only this group's admins can change its billing contact"
    )
    const result = await setBillingContactDal(supabase, groupId, input.name, input.email)
    if (!result.success) throw new UserFacingError(result.error)
  }
)
