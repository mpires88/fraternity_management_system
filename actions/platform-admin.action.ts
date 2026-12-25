'use server'

import {
  createAuthenticatedAction,
  createNoInputQueryAction,
  createValidatedAction,
} from '@/actions/utils/action-helpers'
import type { OrgSwitcherOrg, UpdateParentOrgInput } from '@/dal/platform-admin'
import {
  getOrgSwitcherDataDal,
  getParentOrg,
  getPlatformStats,
  listOrganizations,
  listParentOrgs,
  listPlatformAdmins,
  updateParentOrgDal,
  updateParentOrgSettingsDal,
} from '@/dal/platform-admin'
import {
  getPlatformSettingsForEditDal,
  updateEmailOptionsDal,
  updateEmailTemplatesDal,
  updatePlatformSettingsDal,
} from '@/dal/platform-settings'
import { updatePushEnabledDal } from '@/dal/push'
import { assertPlatformAdmin, isPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import { emailTemplateProblem } from '@/lib/utils/site-email'
import { emailOptionsSchema, emailTemplateSchema } from '@/lib/validations/member'
import { pushEnabledSchema } from '@/lib/validations/push'
import { platformSettingsSchema, updateNationalSettingsSchema } from '@/lib/validations/settings'

export const getParentOrgs = createNoInputQueryAction(async (supabase) => {
  const isAdmin = await isPlatformAdmin(supabase)
  if (!isAdmin) return []
  return listParentOrgs(supabase)
}, 'Failed to load organizations')

export const getParentOrgById = createAuthenticatedAction(
  async (supabase, _actor, input: { id: string }) => {
    const isAdmin = await isPlatformAdmin(supabase)
    if (!isAdmin) return { success: false as const, error: 'Not authorized' }
    const org = await getParentOrg(supabase, input.id)
    if (!org) return { success: false as const, error: 'Organization not found' }
    return { success: true as const, data: org }
  }
)

export const updateParentOrg = createAuthenticatedAction(
  async (supabase, _actor, input: { id: string } & UpdateParentOrgInput) => {
    const isAdmin = await isPlatformAdmin(supabase)
    if (!isAdmin) return { success: false as const, error: 'Not authorized' }
    const { id, ...updates } = input
    const org = await updateParentOrgDal(supabase, id, updates)
    if (!org) return { success: false as const, error: 'Failed to update' }
    return { success: true as const, data: org }
  }
)

/** 16.5: national-tier settings (terminology / governance / default
 * features / per-key locks). Zod-validated (review tightening #5); the DAL
 * merge preserves unmanaged top-level keys. */
export const updateParentOrgSettings = createValidatedAction(
  updateNationalSettingsSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await updateParentOrgSettingsDal(supabase, input.id, input.settings)
    if (!result.success) throw new UserFacingError(result.error)
  }
)

/** 16.7: platform_settings product identity + platform-tier defaults.
 * plan_defaults is not writable — billing stays read-only groundwork. */
export const updatePlatformSettings = createValidatedAction(
  platformSettingsSchema,
  async (supabase, actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await updatePlatformSettingsDal(supabase, input, actor.user.id)
    if (!result.success) throw new UserFacingError(result.error)
  }
)

export const getOrganizations = createNoInputQueryAction(async (supabase) => {
  const isAdmin = await isPlatformAdmin(supabase)
  if (!isAdmin) return []
  return listOrganizations(supabase)
}, 'Failed to load organizations')

export const getPlatformAdmins = createNoInputQueryAction(async (supabase) => {
  const isAdmin = await isPlatformAdmin(supabase)
  if (!isAdmin) return []
  return listPlatformAdmins(supabase)
}, 'Failed to load admins')

/** Data for the platform-admin org/group switchers in the sidebar. */
export const getOrgSwitcherData = createNoInputQueryAction<OrgSwitcherOrg[]>(async (supabase) => {
  const isAdmin = await isPlatformAdmin(supabase)
  if (!isAdmin) return []

  return getOrgSwitcherDataDal(supabase)
}, 'Failed to load organizations')

export const getStats = createNoInputQueryAction(async (supabase) => {
  const isAdmin = await isPlatformAdmin(supabase)
  if (!isAdmin) return { parentOrgs: 0, organizations: 0, groups: 0, persons: 0 }
  return getPlatformStats(supabase)
}, 'Failed to load stats')

/**
 * Turns the site's invite emails on or off (Phase 25.2). Platform admins
 * only; with a switch off the buttons that would send do not appear.
 */
export const updateEmailOptions = createValidatedAction(
  emailOptionsSchema,
  async (supabase, actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await updateEmailOptionsDal(supabase, input, actor.user.id)
    if (!result.success) throw new UserFacingError(result.error ?? 'Settings not saved')
    return input
  },
  { revalidatePaths: ['/platform-admin/settings'] }
)

/**
 * The site switch for phone notifications (Phase 27.3). Platform admins
 * only. Off by default; when on, nothing is sent until the server has its
 * push keys.
 */
export const updatePushEnabled = createValidatedAction(
  pushEnabledSchema,
  async (supabase, actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await updatePushEnabledDal(supabase, input.enabled, actor.user.id)
    if (!result.success) throw new UserFacingError(result.error ?? 'Settings not saved')
    return input
  },
  { revalidatePaths: ['/platform-admin/settings'] }
)

/**
 * Saves what one kind of email says, or puts the original wording back
 * (Phase 25.3). Platform admins only. The wording is checked first: an
 * invite without its link would be useless.
 */
export const updateEmailTemplate = createValidatedAction(
  emailTemplateSchema,
  async (supabase, actor, input) => {
    await assertPlatformAdmin(supabase)
    const template = input.template && {
      subject: input.template.subject.trim(),
      body: input.template.body.trim(),
    }
    const problem = template && emailTemplateProblem(input.kind, template)
    if (problem) throw new UserFacingError(problem)
    // Strict read: saving over a fallback would wipe the other kind's wording.
    const { email_templates } = await getPlatformSettingsForEditDal(supabase)
    const next = { ...email_templates }
    if (template) next[input.kind] = template
    else delete next[input.kind]
    const result = await updateEmailTemplatesDal(supabase, next, actor.user.id)
    if (!result.success) throw new UserFacingError(result.error ?? 'Wording not saved')
    return { kind: input.kind, edited: template != null }
  },
  { revalidatePaths: ['/platform-admin/settings'] }
)
