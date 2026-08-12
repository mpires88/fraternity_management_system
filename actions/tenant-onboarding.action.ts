'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import { createParentOrgDal, provisionChapterDal } from '@/dal/platform-admin'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import {
  createNationalOrgSchema,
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
