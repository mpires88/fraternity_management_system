'use server'

import {
  createNoInputOrgAuthenticatedAction,
  createValidatedAction,
  createValidatedOrgAction,
} from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import {
  approveExtraPeopleDal,
  getExtraPeopleQuoteDal,
  getGroupSubscriptionDal,
  listGroupKindsForOrganizationDal,
  saveGroupKindDal,
  savePlanDal,
  setBillingContactDal,
  setGroupSubscriptionDal,
  setPeopleLimitEnabledDal,
  setPlanFeaturesEnabledDal,
  updateLapseSettingsDal,
} from '@/dal/subscriptions'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import { blocksForOneMore } from '@/lib/utils/subscription'
import {
  billingContactSchema,
  extraPeopleSchema,
  groupKindSchema,
  kindsForOrganizationSchema,
  lapseSettingsSchema,
  peopleLimitSchema,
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
  },
  // fixing billing is the one thing a lapsed group must still be able to do
  { allowWhenLapsed: true }
)

/** Platform admins add a kind of group to a national, or change one. */
export const saveGroupKind = createValidatedAction(
  groupKindSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await saveGroupKindDal(supabase, input)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/platform-admin/national-orgs'] }
)

/** The kinds of group on offer for one chapter, for the "add a group" form. */
export const getGroupKindsForOrganization = createValidatedAction(
  kindsForOrganizationSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    return listGroupKindsForOrganizationDal(supabase, input.organization_id)
  }
)

/** Platform admins turn the overdue-payment stages on or off and set their lengths. */
export const updateLapseSettings = createValidatedAction(
  lapseSettingsSchema,
  async (supabase, actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await updateLapseSettingsDal(supabase, input, actor.user.id)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/platform-admin/subscriptions'] }
)

const PEOPLE_ADMIN_ONLY = "Only this group's admins can change how many people it covers"

/** What covering more (or fewer) people would cost, for the prompt an admin approves. */
export const getExtraPeopleQuote = createValidatedOrgAction(
  extraPeopleSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, PEOPLE_ADMIN_ONLY)
    const result = await getExtraPeopleQuoteDal(supabase, groupId, input.blocks_to)
    if (!result.success) throw new UserFacingError(result.error)
    return result.data
  },
  // only reads
  { allowWhenLapsed: true }
)

/**
 * The price of making room for one more person, for the prompt shown where
 * a role or office was just refused.
 */
export const getOneMorePersonQuote = createNoInputOrgAuthenticatedAction(
  async (supabase, _actor, groupId) => {
    await assertGroupAdmin(supabase, groupId, PEOPLE_ADMIN_ONLY)
    const sub = await getGroupSubscriptionDal(supabase, groupId)
    if (!sub || sub.included_people == null) {
      throw new UserFacingError("This group's plan has no limit on people")
    }
    const result = await getExtraPeopleQuoteDal(
      supabase,
      groupId,
      blocksForOneMore(sub.people_count ?? 0, sub)
    )
    if (!result.success) throw new UserFacingError(result.error)
    return result.data
  },
  // only reads
  { allowWhenLapsed: true }
)

/** A group admin agrees to the cost of more people. It goes on the next bill. */
export const approveExtraPeople = createValidatedOrgAction(
  extraPeopleSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, PEOPLE_ADMIN_ONLY)
    const result = await approveExtraPeopleDal(supabase, groupId, input.blocks_to)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/admin'] }
)

/** Platform admins decide whether a plan hides the features it leaves out. */
export const setPlanFeaturesEnabled = createValidatedAction(
  peopleLimitSchema,
  async (supabase, actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await setPlanFeaturesEnabledDal(supabase, input.enabled, actor.user.id)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/platform-admin/subscriptions'] }
)

/** Platform admins decide whether going past a plan's limit on people is refused. */
export const setPeopleLimitEnabled = createValidatedAction(
  peopleLimitSchema,
  async (supabase, actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await setPeopleLimitEnabledDal(supabase, input.enabled, actor.user.id)
    if (!result.success) throw new UserFacingError(result.error)
  },
  { revalidatePaths: ['/platform-admin/subscriptions'] }
)
