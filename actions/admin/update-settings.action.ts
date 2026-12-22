'use server'

import {
  createOrgAuthenticatedAction,
  createValidatedOrgAction,
} from '@/actions/utils/action-helpers'
import { assertGroupAdmin } from '@/actions/utils/assert-group-admin'
import {
  activateTermDal,
  createPositionDal,
  createTermDal,
  deletePositionDal,
  deleteRoleTypeDal,
  deleteStatusDefinitionDal,
  deleteTermDefinitionDal,
  getPositionKeysDal,
  setCoreOfficeDal,
  updateGroupSettingsDal,
  updateOrgDetailsDal,
  updatePositionDal,
  upsertRoleTypeDal,
  upsertStatusDefinitionDal,
  upsertTermDefinitionDal,
} from '@/dal/admin'
import { resolveGroupSettingsDal } from '@/dal/platform-settings'
import { UserFacingError } from '@/lib/errors'
import { positionSlug } from '@/lib/utils/core-offices'
import { orgCodeProblem } from '@/lib/utils/hrefs'
import { withRushPeriod } from '@/lib/utils/navigation'
import { applyGroupSettingsWrite } from '@/lib/utils/settings'
import { setCoreOfficeSchema, upsertPositionSchema } from '@/lib/validations/position'
import {
  groupSettingsSchema,
  groupSettingsWriteSchema,
  rushPeriodSchema,
} from '@/lib/validations/settings'

// ── Org Details ─────────────────────────────────────────────────────────────

type OrgDetailsInput = {
  name: string
  /** Omit to leave as is; empty clears it */
  legalName?: string | null
  /** Omit to leave the address code as is */
  code?: string
  features: Record<string, boolean>
}

export const updateOrgDetails = createOrgAuthenticatedAction<OrgDetailsInput, void>(
  async (supabase, _actor, groupId, input) => {
    const name = input.name?.trim() ?? ''
    if (name.length < 2 || name.length > 120) {
      throw new UserFacingError('The name needs 2 to 120 characters.')
    }
    if ((input.legalName?.trim().length ?? 0) > 200) {
      throw new UserFacingError('The legal name can be at most 200 characters.')
    }
    const code = input.code?.trim().toLowerCase()
    if (code !== undefined) {
      const problem = orgCodeProblem(code)
      if (problem) throw new UserFacingError(problem)
    }
    return updateOrgDetailsDal(supabase, groupId, { ...input, name, code })
  }
)

// ── Group settings overrides (16.5) ─────────────────────────────────────────

export const updateGroupSettings = createValidatedOrgAction(
  groupSettingsWriteSchema,
  async (supabase, _actor, groupId, input) => {
    // Re-resolve at write time — the lock is enforced HERE, not by the
    // disabled UI control (review tightening #4). RLS (groups_update →
    // organization_admins) is the access boundary; the DAL's row-changed
    // check surfaces a silent no-op.
    const { effective, columns } = await resolveGroupSettingsDal(supabase, groupId)
    const applied = applyGroupSettingsWrite(columns, effective, input)
    if (!applied.ok) throw new UserFacingError(applied.error)

    // Tightening #5: the managed sections must leave here schema-valid
    // (per-key value types — terminology strings, governance 0..1 numbers)
    const managed: Record<string, unknown> = {}
    if (applied.settings.terminology !== undefined)
      managed.terminology = applied.settings.terminology
    if (applied.settings.governance !== undefined) managed.governance = applied.settings.governance
    if (applied.settings.general !== undefined) managed.general = applied.settings.general
    const parsed = groupSettingsSchema.safeParse(managed)
    if (!parsed.success) {
      const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
      throw new UserFacingError(`Invalid setting value — ${detail}`)
    }

    await updateGroupSettingsDal(supabase, groupId, {
      settings: applied.settings,
      terminology: applied.terminology,
    })
  }
)

// ── Rush period ─────────────────────────────────────────────────────────────
// While today falls inside it, the recruitment tab joins the phone bottom bar
// (lib/utils/navigation.ts). Stored in groups.settings.recruitment.

export const updateRushPeriod = createValidatedOrgAction(
  rushPeriodSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can set the rush period')
    const { columns } = await resolveGroupSettingsDal(supabase, groupId)
    await updateGroupSettingsDal(supabase, groupId, {
      settings: withRushPeriod(columns.settings, input.period),
      terminology: columns.terminology,
    })
  }
)

// ── Role Types ───────────────────────────────────────────────────────

type UpsertRoleTypeInput = {
  id?: string
  name: string
  slug: string
  access_level: string
  can_vote: boolean
  can_hold_office: boolean
  can_attend_events: boolean
  can_view_roster: boolean
  can_view_financials: boolean
  can_submit_expenses: boolean
  can_view_minutes: boolean
  can_speak_at_meetings: boolean
  can_view_documents: boolean
  color: string | null
  display_order: number
  is_default: boolean
}

export const upsertRoleType = createOrgAuthenticatedAction<UpsertRoleTypeInput, void>(
  async (supabase, _actor, groupId, input) => upsertRoleTypeDal(supabase, groupId, input)
)

type DeleteByIdInput = { id: string }

export const deleteRoleType = createOrgAuthenticatedAction<DeleteByIdInput, void>(
  async (supabase, _actor, _groupId, input) => deleteRoleTypeDal(supabase, input.id)
)

// ── Status Definitions ──────────────────────────────────────────────────────

type UpsertStatusInput = {
  id?: string
  name: string
  slug: string
  description?: string
  color: string | null
  display_order: number
  override_access_level: string | null
  override_can_vote: boolean | null
  override_can_hold_office: boolean | null
  override_can_attend_events: boolean | null
}

export const upsertStatusDefinition = createOrgAuthenticatedAction<UpsertStatusInput, void>(
  async (supabase, _actor, groupId, input) => upsertStatusDefinitionDal(supabase, groupId, input)
)

export const deleteStatusDefinition = createOrgAuthenticatedAction<DeleteByIdInput, void>(
  async (supabase, _actor, _groupId, input) => deleteStatusDefinitionDal(supabase, input.id)
)

// ── Positions ───────────────────────────────────────────────────────────────

export const upsertPosition = createValidatedOrgAction(
  upsertPositionSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can change positions')
    const { id, ...fields } = input
    const existing = await getPositionKeysDal(supabase, groupId)
    if (id) {
      if (!existing.some((p) => p.id === id)) {
        throw new UserFacingError('That position is not in this group.')
      }
      await updatePositionDal(supabase, groupId, id, fields)
      return
    }
    await createPositionDal(supabase, groupId, {
      ...fields,
      slug: positionSlug(
        fields.title,
        existing.map((p) => p.slug)
      ),
      display_order: (existing.length + 1) * 10,
    })
  }
)

export const deletePosition = createOrgAuthenticatedAction<DeleteByIdInput, void>(
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can change positions')
    const target = (await getPositionKeysDal(supabase, groupId)).find((p) => p.id === input.id)
    if (!target) throw new UserFacingError('That position is not in this group.')
    if (target.is_locked || target.system_role_id) {
      throw new UserFacingError('A core office cannot be deleted. It can be renamed.')
    }
    await deletePositionDal(supabase, groupId, input.id)
  }
)

/** Sets up a core office: with `positionId`, an existing position becomes it. */
export const setCoreOffice = createValidatedOrgAction(
  setCoreOfficeSchema,
  async (supabase, _actor, groupId, input) => {
    await assertGroupAdmin(supabase, groupId, 'Only group admins can set up core offices')
    await setCoreOfficeDal(supabase, groupId, input.roleSlug, input.positionId ?? null)
  }
)

// ── Term Definitions ──────────────────────────────────────────────────────────

type UpsertTermDefInput = {
  id?: string
  name: string
  slug: string
  ordinal: number
  start_month: number
  start_day: number
  end_month: number
  end_day: number
  has_elections: boolean
  has_budget: boolean
  has_rush: boolean
}

export const upsertTermDefinition = createOrgAuthenticatedAction<UpsertTermDefInput, void>(
  async (supabase, _actor, groupId, input) => upsertTermDefinitionDal(supabase, groupId, input)
)

export const deleteTermDefinition = createOrgAuthenticatedAction<DeleteByIdInput, void>(
  async (supabase, _actor, _groupId, input) => deleteTermDefinitionDal(supabase, input.id)
)

// ── Terms ─────────────────────────────────────────────────────────────────────

type CreateTermInput = {
  definition_id: string
  name: string
  year: number
  starts_on: string
  ends_on: string
}

export const createTerm = createOrgAuthenticatedAction<CreateTermInput, void>(
  async (supabase, _actor, groupId, input) => createTermDal(supabase, groupId, input)
)

type ActivateTermInput = { termId: string }

export const activateTerm = createOrgAuthenticatedAction<ActivateTermInput, void>(
  async (supabase, _actor, groupId, input) => activateTermDal(supabase, groupId, input.termId)
)
