'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import {
  createParentOrgDal,
  findPersonsByEmailDal,
  provisionAdvisoryGroupDal,
  provisionChapterDal,
} from '@/dal/platform-admin'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { previewAdvisoryAdmin } from '@/lib/utils/advisory-admin'
import {
  createNationalOrgSchema,
  previewAdvisoryAdminSchema,
  provisionAdvisoryGroupSchema,
  provisionChapterSchema,
} from '@/lib/validations/tenant-onboarding'

export const createNationalOrg = createValidatedAction(
  createNationalOrgSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await createParentOrgDal(supabase, {
      name: input.name,
      slug: input.slug,
      primary_color: input.primary_color ?? null,
      secondary_color: input.secondary_color ?? null,
    })
    if (!result.success) throw new UserFacingError(result.error)
    return { id: result.data.id }
  },
  {
    revalidatePaths: [
      '/platform-admin',
      '/platform-admin/national-orgs',
      '/platform-admin/onboarding',
    ],
  }
)

/**
 * Atomic: the provision_chapter RPC runs the whole seven-step creation in
 * one transaction (16.4 / review tightening #1) — no partial tenants.
 */
export const provisionChapter = createValidatedAction(
  provisionChapterSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    if (input.term_ends <= input.term_starts)
      throw new UserFacingError('The term must end after it starts')

    const result = await provisionChapterDal(supabase, {
      parent_org_id: input.parent_org_id,
      org_name: input.org_name,
      org_slug: input.org_slug,
      university_id: input.university_id ?? null,
      group_name: input.group_name,
      group_slug: input.group_slug,
      term_name: input.term_name,
      term_starts: input.term_starts,
      term_ends: input.term_ends,
      admin_email: input.admin_email,
      admin_name: input.admin_name,
    })
    if (!result.success) throw new UserFacingError(result.error)

    return {
      organization_id: result.data.organization_id,
      group_id: result.data.group_id,
      term_id: result.data.term_id,
      claim_path: `/claim/${result.data.claim_token}`,
    }
  },
  { revalidatePaths: ['/platform-admin', '/platform-admin/chapters'] }
)

/**
 * 18.7: an advisory group (housing corporation, alumni chapter, advisory
 * board) beside an existing chapter, with its relationship to it. Atomic —
 * the provision_advisory_group RPC does it all in one transaction.
 */
export const provisionAdvisoryGroup = createValidatedAction(
  provisionAdvisoryGroupSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await provisionAdvisoryGroupDal(supabase, input)
    if (!result.success) throw new UserFacingError(result.error)
    return {
      group_id: result.data.group_id,
      admin_was_existing: result.data.admin_was_existing,
      claim_path: result.data.claim_token ? `/claim/${result.data.claim_token}` : null,
    }
  },
  { revalidatePaths: ['/platform-admin', '/platform-admin/chapters'] }
)

/**
 * What the advisory-group setup will do with the first admin's email: reuse
 * the one person who has it, create a new person, or refuse (several people
 * share it). Shown for confirmation before anything is created (user decision
 * 2026-12-19). People are platform-wide, so the lookup needs the service
 * role — gated on platform admin first.
 */
export const previewAdvisoryGroupAdmin = createValidatedAction(
  previewAdvisoryAdminSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const matches = await findPersonsByEmailDal(createServiceRoleClient(), input.admin_email)
    return previewAdvisoryAdmin(matches)
  }
)
