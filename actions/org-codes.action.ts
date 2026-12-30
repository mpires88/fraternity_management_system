'use server'

import { createValidatedAction } from '@/actions/utils/action-helpers'
import { rebuildChapterCodeDal, setNationalCodeDal, setSchoolCodeDal } from '@/dal/org-codes'
import { assertPlatformAdmin } from '@/lib/auth/org-context'
import { UserFacingError } from '@/lib/errors'
import {
  nationalCodeSchema,
  rebuildChapterCodeSchema,
  schoolCodeSchema,
} from '@/lib/validations/org-codes'

const PATHS = { revalidatePaths: ['/platform-admin/codes'] }

/** Sets a national's three-letter code. Platform admins only. Chapters keep their codes. */
export const setNationalCode = createValidatedAction(
  nationalCodeSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await setNationalCodeDal(supabase, input.id, input.code)
    if (!result.success) throw new UserFacingError(result.error ?? 'The code was not saved.')
    return input
  },
  PATHS
)

/** Sets a school's code. Platform admins only. Chapters keep their codes. */
export const setSchoolCode = createValidatedAction(
  schoolCodeSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await setSchoolCodeDal(supabase, input.id, input.code)
    if (!result.success) throw new UserFacingError(result.error ?? 'The code was not saved.')
    return input
  },
  PATHS
)

/** Gives one chapter the code its national and school now make. The old code redirects. */
export const rebuildChapterCode = createValidatedAction(
  rebuildChapterCodeSchema,
  async (supabase, _actor, input) => {
    await assertPlatformAdmin(supabase)
    const result = await rebuildChapterCodeDal(supabase, input.id)
    if (!result.success) throw new UserFacingError(result.error)
    return result.data
  },
  PATHS
)
