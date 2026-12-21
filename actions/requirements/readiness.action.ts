'use server'

import { createOrgAuthenticatedAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { getActiveTermDal } from '@/dal/recruitment'
import { getUnfinishedItemsDal } from '@/dal/requirements'
import type { UnfinishedItem } from '@/lib/utils/readiness'

/**
 * What a member has not finished this term, for the warning shown before an
 * admin changes their role or status (Phase 20.9). It only informs: the
 * change is never blocked.
 */
export const getUnfinishedItems = createOrgAuthenticatedAction<
  { personId: string },
  UnfinishedItem[]
>(async (supabase, _actor, groupId, input) => {
  await assertGroupAdmin(supabase, groupId, 'Only group admins can see this')
  const term = await getActiveTermDal(supabase, groupId)
  if (!term) return []
  return getUnfinishedItemsDal(supabase, groupId, term.id, input.personId)
})
