'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  createNationalOrgSchema,
  provisionChapterSchema,
} from '@/lib/validations/tenant-onboarding'

async function assertPlatformAdmin(supabase: DbClient): Promise<void> {
  const { data } = await supabase.rpc('is_platform_admin')
  if (data !== true) throw new UserFacingError('Only platform admins can do this')
}

export const createNationalOrg = createValidatedAction(
  createNationalOrgSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const { data, error } = await supabase
      .from('parent_organizations')
      .insert({
        name: input.name.trim(),
        slug: input.slug,
        org_type: 'fraternity',
        primary_color: input.primary_color ?? null,
        secondary_color: input.secondary_color ?? null,
      })
      .select('id')
      .single()
    if (error) {
      if (error.code === '23505') throw new UserFacingError('That slug is already taken')
      throw new UserFacingError(error.message)
    }
    return { id: data.id }
  },
  { revalidatePaths: ['/platform-admin', '/platform-admin/national-orgs'] }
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

    const { data, error } = await supabase.rpc('provision_chapter', {
      p_parent_org_id: input.parent_org_id,
      p_org_name: input.org_name,
      p_org_slug: input.org_slug,
      // Must be an explicit null — an omitted key changes the RPC signature
      // PostgREST looks up. The generated arg type is non-nullable (the SQL
      // param is a plain uuid); the function handles null fine.
      p_university_id: (input.university_id ?? null) as string,
      p_group_name: input.group_name,
      p_group_slug: input.group_slug,
      p_term_name: input.term_name,
      p_term_starts: input.term_starts,
      p_term_ends: input.term_ends,
      p_admin_email: input.admin_email,
      p_admin_name: input.admin_name,
    })
    if (error) {
      if (error.code === '23505')
        throw new UserFacingError('That organization slug is already taken under this national org')
      throw new UserFacingError(error.message)
    }

    const result = data as {
      organization_id: string
      group_id: string
      term_id: string
      claim_token: string
    }
    return {
      organization_id: result.organization_id,
      group_id: result.group_id,
      term_id: result.term_id,
      claim_path: `/claim/${result.claim_token}`,
    }
  },
  { revalidatePaths: ['/platform-admin', '/platform-admin/chapters'] }
)
