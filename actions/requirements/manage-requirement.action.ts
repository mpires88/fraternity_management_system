'use server'

import {
  createAuthenticatedAction,
  createOrgAuthenticatedAction,
} from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import {
  assertCanActOnAssignments,
  assertCanEditRequirement,
} from '@/actions/utils/assert-requirement-access'
import { getFullAccessPersonIdsDal } from '@/dal/members'
import {
  notifyEntryAnswered,
  notifyEntryToConfirm,
  notifyProgressApproved,
  notifyRequirementAssigned,
  notifySubmissionToVerify,
} from '@/dal/notification-triggers'
import {
  getRequirementManagersDal,
  getRequirementRunnerPersonIdsDal,
  setProgramManagersDal,
  setRequirementManagersDal,
} from '@/dal/requirement-managers'
import {
  createProgramDal,
  getProgramByIdDal,
  getProgramsForGroupDal,
  getRequirementProgramIdsDal,
  setRequirementProgramDal,
} from '@/dal/requirement-programs'
import {
  answerProgressEntryDal,
  approveProgressEntryDal,
  archiveRequirementDal,
  bulkMarkAttendanceDal,
  createProgressEntryDal,
  createRequirementDal,
  getAssignmentSubmissionContextDal,
  getAudienceContext,
  getEntryPartnerOptionsDal,
  getFixWindowHoursDal,
  getProgressEntryAssignmentIdDal,
  getProgressEntryMetaDal,
  getRequirementById,
  getRequirementsForClone,
  getTermStartDatesDal,
  insertAssignmentsDal,
  rejectProgressEntryDal,
  updateAssignmentOfficerDal,
  updateAssignmentStatusDal,
  updateRequirementDal,
} from '@/dal/requirements'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import {
  inFixWindow,
  type LockedRules,
  lockedChangeProblem,
  STRICT_ONLY_WORDING,
} from '@/lib/utils/requirement-stage'
import { expandAudience } from '@/lib/utils/requirements'
import type { CreateRequirementInput, UpdateRequirementInput } from '@/lib/validations/requirement'

/** The program must be an active one of this group and term. */
async function assertProgramFits(
  supabase: DbClient,
  groupId: string,
  termId: string,
  programId: string
): Promise<void> {
  const program = await getProgramByIdDal(supabase, programId)
  if (
    !program ||
    program.group_id !== groupId ||
    program.term_id !== termId ||
    !program.is_active
  ) {
    throw new UserFacingError('That program is not part of this group and term')
  }
}

export const createRequirement = createOrgAuthenticatedAction<CreateRequirementInput, void>(
  async (supabase, actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can manage requirements')
    if (input.program_id) {
      await assertProgramFits(supabase, groupId, input.term_id, input.program_id)
    }
    // A new requirement is a draft: members see nothing and nobody is assigned
    // until an admin publishes it (Phase 20.5a). The one exception is a list
    // of chosen people, which is not stored and so cannot wait.
    const isDraft = input.assign_to !== 'custom'
    const requirementId = await createRequirementDal(supabase, groupId, actor.personId, {
      ...input,
      stage: isDraft ? 'draft' : 'published',
    })
    if (input.program_id) {
      await setRequirementProgramDal(supabase, requirementId, input.program_id)
    }

    const managerPositionIds = input.manager_position_ids ?? []
    const managerSubgroupIds = input.manager_subgroup_ids ?? []
    if (managerPositionIds.length > 0 || managerSubgroupIds.length > 0) {
      await setRequirementManagersDal(
        supabase,
        requirementId,
        actor.personId,
        managerPositionIds,
        managerSubgroupIds
      )
    }
    if (isDraft) return

    const ctx = await getAudienceContext(supabase, groupId, input.term_id)
    const personIds = expandAudience(
      {
        assign_to: input.assign_to,
        audience_role_type_ids: input.audience_role_type_ids,
        audience_status_ids: input.audience_status_ids,
        audience_position_ids: input.audience_position_ids,
        audience_subgroup_ids: input.audience_subgroup_ids,
        custom_person_ids: input.custom_person_ids,
      },
      ctx
    )

    await insertAssignmentsDal(supabase, requirementId, personIds)

    const assigneesExceptCreator = personIds.filter((pid) => pid !== actor.personId)
    await notifyRequirementAssigned(
      supabase,
      groupId,
      input.title,
      '/requirements',
      assigneesExceptCreator
    )
  }
)

export const updateRequirement = createOrgAuthenticatedAction<UpdateRequirementInput, void>(
  async (supabase, actor, groupId, input) => {
    const {
      id,
      manager_position_ids,
      manager_subgroup_ids,
      program_id,
      assign_to,
      audience_role_type_ids,
      audience_status_ids,
      audience_position_ids,
      audience_subgroup_ids,
      entry_confirmation,
      count_each_person_once,
      rate_category_id,
      ...fields
    } = input
    // How entries are confirmed: a draft, or the short window after publishing.
    const entryRules = {
      ...(entry_confirmation === undefined ? {} : { entry_confirmation }),
      ...(count_each_person_once === undefined ? {} : { count_each_person_once }),
      ...(rate_category_id === undefined ? {} : { rate_category_id }),
    }
    const access = await assertCanEditRequirement(supabase, groupId, id)
    const current = await getRequirementById(supabase, id)
    if (!current) throw new UserFacingError('That requirement is no longer there')

    // For a short while after publishing an admin can still correct it.
    const fixing =
      access.canAdmin &&
      current.stage === 'published' &&
      inFixWindow(current.published_at, await getFixWindowHoursDal(supabase, groupId), new Date())
    if (fixing) {
      await updateRequirementDal(supabase, id, { ...fields, ...entryRules })
    } else if (current.stage === 'published') {
      // Locked: say why before the database refuses (it is the boundary).
      const currentProgramId = (current as { program_id?: string | null }).program_id ?? null
      const program = currentProgramId ? await getProgramByIdDal(supabase, currentProgramId) : null
      const before: LockedRules = {
        due_at: current.due_at,
        occurs_at: current.occurs_at,
        amount_cents: current.amount_cents,
        quota_target: current.quota_target,
        requires_verification: current.requires_verification,
      }
      const after: LockedRules = {
        due_at: fields.due_at === undefined ? before.due_at : fields.due_at,
        occurs_at: fields.occurs_at === undefined ? before.occurs_at : fields.occurs_at,
        amount_cents: fields.amount_cents === undefined ? before.amount_cents : fields.amount_cents,
        quota_target: fields.quota_target === undefined ? before.quota_target : fields.quota_target,
        requires_verification: fields.requires_verification ?? before.requires_verification,
      }
      const problem = lockedChangeProblem(before, after, program?.firmness === 'strict')
      if (problem) throw new UserFacingError(problem)
      const stored = current as { entry_confirmation?: string; count_each_person_once?: boolean }
      if (
        (entry_confirmation !== undefined && entry_confirmation !== stored.entry_confirmation) ||
        (count_each_person_once !== undefined &&
          count_each_person_once !== stored.count_each_person_once)
      ) {
        throw new UserFacingError(
          'How entries are confirmed cannot change once a requirement is published'
        )
      }
      if (
        rate_category_id !== undefined &&
        rate_category_id !==
          ((current as { rate_category_id?: string | null }).rate_category_id ?? null)
      ) {
        throw new UserFacingError(
          'Which events count cannot change once a requirement is published'
        )
      }
      if (program_id !== undefined && program_id !== currentProgramId) {
        const target = program_id ? await getProgramByIdDal(supabase, program_id) : null
        if (program?.firmness === 'strict' || target?.firmness === 'strict') {
          throw new UserFacingError(`${STRICT_ONLY_WORDING}.`)
        }
      }
      await updateRequirementDal(supabase, id, fields)
    } else {
      // A draft: who it is for can still change.
      const audience = assign_to
        ? {
            assign_to,
            audience_role_type_ids: assign_to === 'role_types' ? audience_role_type_ids : null,
            audience_status_ids: assign_to === 'statuses' ? audience_status_ids : null,
            audience_position_ids: assign_to === 'positions' ? audience_position_ids : null,
            audience_subgroup_ids: assign_to === 'subgroups' ? audience_subgroup_ids : null,
          }
        : {}
      await updateRequirementDal(supabase, id, { ...fields, ...entryRules, ...audience })
    }

    // Moving it between programs changes who runs it: admin work.
    if (program_id !== undefined) {
      if (!access.canAdmin) {
        throw new UserFacingError('Only an admin can move a requirement to another program')
      }
      if (program_id) {
        const requirement = await getRequirementById(supabase, id)
        if (!requirement) throw new UserFacingError('That requirement is no longer there')
        await assertProgramFits(supabase, groupId, requirement.term_id, program_id)
      }
      await setRequirementProgramDal(supabase, id, program_id)
    }

    // Choosing who runs it is admin work; the chair's edit leaves it alone.
    if (manager_position_ids !== undefined || manager_subgroup_ids !== undefined) {
      if (!access.canAdmin) {
        throw new UserFacingError('Only an admin can choose who runs a requirement')
      }
      await setRequirementManagersDal(
        supabase,
        id,
        actor.personId,
        manager_position_ids ?? [],
        manager_subgroup_ids ?? []
      )
    }
  }
)

type ArchiveInput = { id: string }

export const archiveRequirement = createOrgAuthenticatedAction<ArchiveInput, void>(
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can manage requirements')
    return archiveRequirementDal(supabase, input.id)
  }
)

type AssignmentStatusInput = { assignmentId: string; status: string; progress?: number }

export const updateAssignmentStatus = createAuthenticatedAction<AssignmentStatusInput, void>(
  async (supabase, actor, input) => {
    await updateAssignmentStatusDal(supabase, input.assignmentId, input.status, input.progress)

    if (input.status === 'submitted') {
      const ctx = await getAssignmentSubmissionContextDal(supabase, input.assignmentId)
      if (ctx) {
        // Admins plus everyone who runs this requirement.
        const [adminIds, runnerIds] = await Promise.all([
          getFullAccessPersonIdsDal(supabase, ctx.groupId),
          getRequirementRunnerPersonIdsDal(supabase, ctx.requirementId),
        ])
        const officerIds = [...new Set([...adminIds, ...runnerIds])].filter(
          (pid) => pid !== actor.personId
        )

        await notifySubmissionToVerify(
          supabase,
          ctx.groupId,
          ctx.submitterName,
          ctx.requirementTitle,
          '/requirements',
          officerIds
        )
      }
    }
  }
)

type MarkCompleteInput = { assignmentId: string }

/** An officer marks someone else's assignment done (records who did it). */
export const markAssignmentComplete = createOrgAuthenticatedAction<MarkCompleteInput, void>(
  async (supabase, actor, groupId, input) => {
    await assertCanActOnAssignments(supabase, groupId, actor.personId, [input.assignmentId])
    await updateAssignmentOfficerDal(supabase, input.assignmentId, {
      status: 'complete',
      verified_by: actor.personId,
    })
  }
)

type VerifyInput = { assignmentId: string }

export const verifyAssignment = createOrgAuthenticatedAction<VerifyInput, void>(
  async (supabase, actor, groupId, input) => {
    await assertCanActOnAssignments(supabase, groupId, actor.personId, [input.assignmentId])
    await updateAssignmentOfficerDal(supabase, input.assignmentId, {
      status: 'complete',
      verified_by: actor.personId,
    })
  }
)

type BulkAttendanceInput = { assignmentIds: string[] }

export const bulkMarkAttendance = createOrgAuthenticatedAction<BulkAttendanceInput, void>(
  async (supabase, actor, groupId, input) => {
    await assertCanActOnAssignments(supabase, groupId, actor.personId, input.assignmentIds)
    await bulkMarkAttendanceDal(supabase, input.assignmentIds, actor.personId)
  }
)

type SyncInput = { requirementId: string; termId: string }

export const syncRequirementAssignments = createOrgAuthenticatedAction<SyncInput, void>(
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can manage requirements')
    const req = await getRequirementById(supabase, input.requirementId)
    if (!req) return
    if (req.stage === 'draft') {
      throw new UserFacingError('Publish this requirement first: a draft is not given to anyone')
    }

    const ctx = await getAudienceContext(supabase, groupId, input.termId)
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

    await insertAssignmentsDal(supabase, input.requirementId, personIds)
  }
)

type CloneInput = {
  sourceTermId: string
  targetTermId: string
  /** Copy only this program and its requirements; omit to copy everything. */
  programId?: string
}

export const cloneRequirementsFromTerm = createOrgAuthenticatedAction<CloneInput, number>(
  async (supabase, actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can manage requirements')
    const allSource = await getRequirementsForClone(supabase, groupId, input.sourceTermId)
    const [sourcePrograms, targetPrograms, programIdBySource, sourceManagers] = await Promise.all([
      getProgramsForGroupDal(supabase, groupId, input.sourceTermId),
      getProgramsForGroupDal(supabase, groupId, input.targetTermId),
      getRequirementProgramIdsDal(
        supabase,
        allSource.map((r) => r.id)
      ),
      getRequirementManagersDal(
        supabase,
        allSource.map((r) => r.id)
      ),
    ])

    const wantedPrograms = input.programId
      ? sourcePrograms.filter((p) => p.id === input.programId)
      : sourcePrograms
    if (input.programId && wantedPrograms.length === 0) {
      throw new UserFacingError('That program is not part of the term you are copying from')
    }
    const sourceReqs = input.programId
      ? allSource.filter((r) => programIdBySource[r.id] === input.programId)
      : allSource
    if (sourceReqs.length === 0 && wantedPrograms.length === 0) return 0

    // Each source program becomes a program of the new term. One with the
    // same name already there is reused, so copying twice does not duplicate.
    const targetByName = new Map(targetPrograms.map((p) => [p.name.trim().toLowerCase(), p.id]))
    const newProgramId: Record<string, string> = {}
    for (const program of wantedPrograms) {
      const existing = targetByName.get(program.name.trim().toLowerCase())
      if (existing) {
        newProgramId[program.id] = existing
        continue
      }
      const createdId = await createProgramDal(
        supabase,
        groupId,
        input.targetTermId,
        actor.personId,
        {
          name: program.name,
          description: program.description,
          firmness: program.firmness,
          earns_label: program.earns_label,
          assign_to: program.assign_to,
          audience_role_type_ids: program.audience_role_type_ids,
          audience_status_ids: program.audience_status_ids,
          audience_position_ids: program.audience_position_ids,
          audience_subgroup_ids: program.audience_subgroup_ids,
        }
      )
      await setProgramManagersDal(
        supabase,
        createdId,
        actor.personId,
        program.managers.flatMap((m) => (m.position_id ? [m.position_id] : [])),
        program.managers.flatMap((m) => (m.subgroup_id ? [m.subgroup_id] : []))
      )
      newProgramId[program.id] = createdId
    }

    const termStarts = await getTermStartDatesDal(supabase, [
      input.sourceTermId,
      input.targetTermId,
    ])
    const sourceStart = termStarts[input.sourceTermId]
    const targetStart = termStarts[input.targetTermId]
    const deltaMs =
      sourceStart && targetStart
        ? new Date(targetStart).getTime() - new Date(sourceStart).getTime()
        : 0

    function shiftDate(iso: string | null): string | null {
      if (!iso || deltaMs === 0) return iso
      return new Date(new Date(iso).getTime() + deltaMs).toISOString()
    }

    for (const req of sourceReqs) {
      const reqId = await createRequirementDal(supabase, groupId, actor.personId, {
        title: req.title,
        description: req.description,
        kind: req.kind,
        due_at: shiftDate(req.due_at),
        occurs_at: shiftDate(req.occurs_at),
        amount_cents: req.amount_cents,
        quota_target: req.quota_target,
        quota_unit: req.quota_unit,
        requires_verification: req.requires_verification,
        entry_confirmation: req.entry_confirmation,
        count_each_person_once: req.count_each_person_once,
        rate_category_id: req.rate_category_id,
        assign_to: req.assign_to,
        audience_role_type_ids: req.audience_role_type_ids,
        audience_status_ids: req.audience_status_ids,
        audience_position_ids: req.audience_position_ids,
        audience_subgroup_ids: req.audience_subgroup_ids,
        term_id: input.targetTermId,
        // Copies are drafts: edit them freely, then publish.
        stage: 'draft',
      })

      const copiedProgramId = newProgramId[programIdBySource[req.id] ?? '']
      if (copiedProgramId) await setRequirementProgramDal(supabase, reqId, copiedProgramId)

      // Who runs it is copied too: offices and committees carry over terms.
      const own = sourceManagers.filter((m) => m.requirement_id === req.id)
      if (own.length > 0) {
        await setRequirementManagersDal(
          supabase,
          reqId,
          actor.personId,
          own.flatMap((m) => (m.position_id ? [m.position_id] : [])),
          own.flatMap((m) => (m.subgroup_id ? [m.subgroup_id] : []))
        )
      }
    }

    return sourceReqs.length
  }
)

// --- Progress entries ---

type RecordProgressInput = {
  assignmentId: string
  amount: number
  occurredOn: string
  note: string | null
}

export const recordPayment = createOrgAuthenticatedAction<RecordProgressInput, void>(
  async (supabase, actor, groupId, input) => {
    await assertCanActOnAssignments(supabase, groupId, actor.personId, [input.assignmentId])
    await createProgressEntryDal(supabase, {
      assignmentId: input.assignmentId,
      amount: input.amount,
      occurredOn: input.occurredOn,
      note: input.note,
      loggedBy: actor.personId,
      approvedBy: actor.personId,
    })
  }
)

type LogProgressInput = RecordProgressInput & {
  /** The other member, where the requirement asks the member to name one. */
  withPersonId?: string | null
}

export const logQuotaProgress = createAuthenticatedAction<LogProgressInput, void>(
  async (supabase, actor, input) => {
    // The database decides whether the entry counts yet, and who may be named.
    await createProgressEntryDal(supabase, {
      assignmentId: input.assignmentId,
      amount: input.amount,
      occurredOn: input.occurredOn,
      note: input.note,
      loggedBy: actor.personId,
      approvedBy: null,
      withPersonId: input.withPersonId ?? null,
    })
    if (!input.withPersonId) return
    const context = await getAssignmentSubmissionContextDal(supabase, input.assignmentId)
    if (context) {
      await notifyEntryToConfirm(
        supabase,
        context.groupId,
        input.withPersonId,
        context.submitterName,
        context.requirementTitle,
        '/requirements'
      )
    }
  }
)

/** The members the caller can name on an entry for one of their own assignments. */
export const getEntryPartnerOptions = createAuthenticatedAction<
  { assignmentId: string },
  { id: string; name: string }[]
>(async (supabase, _actor, input) => getEntryPartnerOptionsDal(supabase, input.assignmentId))

/**
 * The member named on an entry confirms it, or says it did not happen (the
 * entry is then removed). Only that member: the database checks.
 */
export const answerProgressEntry = createAuthenticatedAction<
  { entryId: string; confirm: boolean },
  void
>(async (supabase, actor, input) => {
  const answer = await answerProgressEntryDal(supabase, input.entryId, input.confirm)
  if (answer.logged_by !== actor.personId) {
    await notifyEntryAnswered(
      supabase,
      answer.group_id,
      answer.logged_by,
      answer.answered_by_name ?? 'The member you named',
      answer.requirement_title,
      input.confirm,
      '/requirements'
    )
  }
})

type ApproveEntryInput = { entryId: string }

/** The entry's assignment, after checking the caller may act on it. */
async function assertCanActOnEntry(
  supabase: Parameters<typeof assertCanActOnAssignments>[0],
  groupId: string,
  actorPersonId: string,
  entryId: string
): Promise<void> {
  const assignmentId = await getProgressEntryAssignmentIdDal(supabase, entryId)
  if (!assignmentId) throw new UserFacingError('That entry is no longer there. Refresh to see.')
  await assertCanActOnAssignments(supabase, groupId, actorPersonId, [assignmentId])
}

export const approveProgressEntry = createOrgAuthenticatedAction<ApproveEntryInput, void>(
  async (supabase, actor, groupId, input) => {
    await assertCanActOnEntry(supabase, groupId, actor.personId, input.entryId)
    await approveProgressEntryDal(supabase, input.entryId, actor.personId)

    const entry = await getProgressEntryMetaDal(supabase, input.entryId)
    if (entry && entry.loggedBy !== actor.personId) {
      await notifyProgressApproved(
        supabase,
        groupId,
        entry.loggedBy,
        entry.requirementTitle,
        '/requirements'
      )
    }
  }
)

type RejectEntryInput = { entryId: string }

export const rejectProgressEntry = createOrgAuthenticatedAction<RejectEntryInput, void>(
  async (supabase, actor, groupId, input) => {
    await assertCanActOnEntry(supabase, groupId, actor.personId, input.entryId)
    await rejectProgressEntryDal(supabase, input.entryId)
  }
)
