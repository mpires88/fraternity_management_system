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
  approveProgressEntryDal,
  archiveRequirementDal,
  bulkMarkAttendanceDal,
  createProgressEntryDal,
  createRequirementDal,
  getAssignmentSubmissionContextDal,
  getAudienceContext,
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
    const requirementId = await createRequirementDal(supabase, groupId, actor.personId, input)
    if (input.program_id) {
      await setRequirementProgramDal(supabase, requirementId, input.program_id)
    }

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
    const { id, manager_position_ids, manager_subgroup_ids, program_id, ...fields } = input
    const access = await assertCanEditRequirement(supabase, groupId, id)
    await updateRequirementDal(supabase, id, fields)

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

    const ctx = await getAudienceContext(supabase, groupId, input.targetTermId)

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
        assign_to: req.assign_to,
        audience_role_type_ids: req.audience_role_type_ids,
        audience_status_ids: req.audience_status_ids,
        audience_position_ids: req.audience_position_ids,
        audience_subgroup_ids: req.audience_subgroup_ids,
        term_id: input.targetTermId,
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

      await insertAssignmentsDal(supabase, reqId, personIds)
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

export const logQuotaProgress = createAuthenticatedAction<RecordProgressInput, void>(
  async (supabase, actor, input) => {
    await createProgressEntryDal(supabase, {
      assignmentId: input.assignmentId,
      amount: input.amount,
      occurredOn: input.occurredOn,
      note: input.note,
      loggedBy: actor.personId,
      approvedBy: null,
    })
  }
)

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
