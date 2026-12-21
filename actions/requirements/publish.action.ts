'use server'

import { createValidatedOrgAction } from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import { notifyRequirementsPublished } from '@/dal/notification-triggers'
import {
  getAudienceContext,
  getFixWindowHoursDal,
  getRequirementsForGroup,
  insertAssignmentsDal,
  publishRequirementsDal,
} from '@/dal/requirements'
import { UserFacingError } from '@/lib/errors'
import { needsLateReason } from '@/lib/utils/requirement-stage'
import { expandAudience } from '@/lib/utils/requirements'
import { publishRequirementsSchema } from '@/lib/validations/requirement'

/**
 * Publish drafts (Phase 20.5a): from here members see them, the people they
 * are for get them, and they are locked. Admins only. Members are told once,
 * with one notice each however many requirements they got. Publishing after
 * the term's other requirements went out is a late addition: that needs
 * approval and goes through `proposeLateAdditions` instead. The database
 * enforces all of this too (`guard_requirement_publish`).
 */
export const publishRequirements = createValidatedOrgAction(
  publishRequirementsSchema,
  async (supabase, actor, groupId, input): Promise<number> => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can publish requirements')

    const all = await getRequirementsForGroup(supabase, groupId, input.termId)
    const wanted = input.requirementIds ? new Set(input.requirementIds) : null
    const drafts = all.filter(
      (r) => r.stage === 'draft' && r.is_active && (wanted === null || wanted.has(r.id))
    )
    if (drafts.length === 0) throw new UserFacingError('There is nothing to publish')

    // Adding to a term that is already published is a harder change: it goes
    // through a proposal (Phase 20.5b, `proposeLateAdditions`).
    const late = needsLateReason(
      all.filter((r) => r.stage === 'published').map((r) => r.published_at),
      await getFixWindowHoursDal(supabase, groupId),
      new Date()
    )
    if (late) {
      throw new UserFacingError(
        'This term already has published requirements. Adding to them needs approval: send these for approval instead.'
      )
    }

    const publishedIds = new Set(
      await publishRequirementsDal(
        supabase,
        drafts.map((r) => r.id),
        null
      )
    )
    if (publishedIds.size === 0) throw new UserFacingError('Could not publish these requirements')

    // Hand each one to the people it is for, as creating used to do.
    const ctx = await getAudienceContext(supabase, groupId, input.termId)
    const titlesByPerson = new Map<string, string[]>()
    for (const req of drafts) {
      if (!publishedIds.has(req.id)) continue
      const personIds = expandAudience(
        {
          assign_to: req.assign_to as 'all_active',
          audience_role_type_ids: req.audience_role_type_ids,
          audience_status_ids: req.audience_status_ids,
          audience_position_ids: req.audience_position_ids,
          audience_subgroup_ids: req.audience_subgroup_ids,
        },
        ctx
      )
      await insertAssignmentsDal(supabase, req.id, personIds)
      for (const personId of personIds) {
        if (personId === actor.personId) continue
        titlesByPerson.set(personId, [...(titlesByPerson.get(personId) ?? []), req.title])
      }
    }

    await notifyRequirementsPublished(supabase, groupId, '/requirements', titlesByPerson, null)
    return publishedIds.size
  }
)
