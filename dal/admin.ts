import type { SupabaseClient } from '@supabase/supabase-js'

import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { Json } from '@/lib/supabase/types'
import type { CoreRole } from '@/lib/utils/core-offices'

/**
 * Columns and functions from 20261221000011 are not in the generated types
 * until `npm run types:db` is run after the migration is pushed.
 * TODO: drop this (use `supabase` directly) once types.ts is regenerated.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

export type AdminSettingsData = {
  org: {
    id: string
    name: string
    /** The name outsiders see ("MIT Chapter of Sigma Nu"); null = not set */
    legal_name: string | null
    slug: string
    /** Short address code: first URL segment */
    code: string
    org_type: string
    features: Record<string, boolean>
  }
  roleTypes: {
    id: string
    name: string
    slug: string
    access_level: string
    can_vote: boolean | null
    can_hold_office: boolean | null
    can_attend_events: boolean | null
    can_view_roster: boolean | null
    can_view_financials: boolean | null
    can_submit_expenses: boolean | null
    can_view_minutes: boolean | null
    can_speak_at_meetings: boolean | null
    can_view_documents: boolean | null
    color: string | null
    display_order: number | null
    is_default: boolean | null
  }[]
  statusDefinitions: {
    id: string
    name: string
    slug: string
    is_base: boolean | null
    group_id: string | null
    color: string | null
    display_order: number | null
    override_access_level: string | null
    override_can_vote: boolean | null
    override_can_hold_office: boolean | null
    override_can_attend_events: boolean | null
  }[]
  positions: {
    id: string
    title: string
    slug: string
    type: string | null
    permission_level: string | null
    system_role_id: string | null
    officer_selection: string | null
    has_budget: boolean | null
    is_presiding_officer: boolean | null
    max_holders: number | null
    display_order: number | null
    is_locked: boolean | null
    /** The office keeps a committee it leads (Phase 20.6b). */
    has_committee?: boolean | null
  }[]
  /** The platform's core offices, in display order. */
  coreRoles: CoreRole[]
  termDefinitions: {
    id: string
    name: string
    slug: string
    ordinal: number
    start_month: number
    start_day: number
    end_month: number
    end_day: number
    has_elections: boolean | null
    has_budget: boolean | null
    has_rush: boolean | null
    is_active: boolean | null
  }[]
  terms: {
    id: string
    name: string
    definition_id: string
    year: number
    starts_on: string
    ends_on: string
    status: string | null
  }[]
}

export async function getAdminSettings(
  supabase: DbClient,
  groupId: string
): Promise<AdminSettingsData | null> {
  // Look up the group (features live here — per-group, not per-org) + its org
  const { data: group } = await supabase
    .from('groups')
    .select('organization_id, features')
    .eq('id', groupId)
    .single()

  if (!group) return null

  const [orgRes, affRes, statusRes, posRes, termDefRes, termsRes, coreRes] = await Promise.all([
    supabase
      .from('organizations')
      .select('id, name, legal_name, slug, code, org_type, features')
      .eq('id', group.organization_id)
      .single(),
    supabase.from('role_types').select('*').eq('group_id', groupId).order('display_order'),
    supabase
      .from('status_definitions')
      .select('*')
      .or(`group_id.eq.${groupId},group_id.is.null`)
      .order('display_order'),
    supabase.from('positions').select('*').eq('group_id', groupId).order('display_order'),
    supabase.from('term_definitions').select('*').eq('group_id', groupId).order('ordinal'),
    supabase
      .from('terms')
      .select('id, name, definition_id, year, starts_on, ends_on, status')
      .eq('group_id', groupId)
      .order('year', { ascending: false })
      .order('starts_on', { ascending: false }),
    untyped(supabase)
      .from('system_position_roles')
      .select('id, slug, default_name, requires_feature, display_order')
      .eq('is_core', true)
      .order('display_order'),
  ])

  if (!orgRes.data) return null

  return {
    org: {
      ...(orgRes.data as Omit<AdminSettingsData['org'], 'features'>),
      // Features are group-scoped — the sidebar reads the group's flags
      features: (group.features ?? {}) as Record<string, boolean>,
    },
    roleTypes: (affRes.data ?? []) as AdminSettingsData['roleTypes'],
    statusDefinitions: (statusRes.data ?? []) as AdminSettingsData['statusDefinitions'],
    positions: (posRes.data ?? []) as AdminSettingsData['positions'],
    coreRoles: (coreRes.data ?? []) as CoreRole[],
    termDefinitions: (termDefRes.data ?? []) as AdminSettingsData['termDefinitions'],
    terms: (termsRes.data ?? []) as AdminSettingsData['terms'],
  }
}

// ── Mutations ──────────────────────────────────────────────────────────────────

export async function updateGroupSettingsDal(
  supabase: DbClient,
  groupId: string,
  columns: { settings: Record<string, unknown>; terminology: Record<string, unknown> }
): Promise<void> {
  const { data, error } = await supabase
    .from('groups')
    .update({ settings: columns.settings as Json, terminology: columns.terminology as Json })
    .eq('id', groupId)
    .select('id')
  if (error) throw new UserFacingError(error.message)
  // RLS matching 0 rows is silent — without this, a non-admin write would
  // report success (recurring finding #1)
  if (!data?.length) throw new UserFacingError('Settings not saved — admin access required')
}

/**
 * Saves the group's module switches and, when it changed, the organization's
 * name. Each write is checked for a changed row: RLS matching nothing is not
 * an error, and both used to report "Saved" on a no-op (recurring finding #1).
 * Unchanged values are not written, so a caller allowed only one of the two
 * (a platform admin outside the group; a group admin) can still save it.
 *
 * The name belongs to the organization, which the chapter, housing corp and
 * alumni group share: only platform admins may change it
 * (`organizations_admin_all`).
 */
export async function updateOrgDetailsDal(
  supabase: DbClient,
  groupId: string,
  input: {
    name: string
    legalName?: string | null
    /** Omit to leave the address code as is */
    code?: string
    features: Record<string, boolean>
  }
): Promise<void> {
  const { data: group } = await supabase
    .from('groups')
    .select('organization_id, features, organizations(name)')
    .eq('id', groupId)
    .single()

  if (!group) throw new UserFacingError('Group not found')

  const name = input.name.trim()
  if (name === '') throw new UserFacingError('The name cannot be empty')

  // Features are per-group (chapter vs housing corp vs alumni differ, and the
  // sidebar reads the group's flags); the name stays on the organization.
  if (!sameFlags(group.features as Record<string, unknown> | null, input.features)) {
    const { data, error } = await supabase
      .from('groups')
      .update({ features: input.features })
      .eq('id', groupId)
      .select('id')
    if (error) throw new UserFacingError(error.message)
    if (!data?.length) throw new UserFacingError('Modules not saved — admin access required')
  }

  // Only touch the organization when a name actually changed: the Features
  // tab calls this with the name untouched, and people who may edit a group
  // may not be allowed to edit its organization.
  const { data: org } = await supabase
    .from('organizations')
    .select('name, legal_name, code')
    .eq('id', group.organization_id)
    .maybeSingle()
  const legalName =
    input.legalName === undefined ? (org?.legal_name ?? null) : input.legalName?.trim() || null
  const code = input.code ?? org?.code
  if (org && org.name === name && (org.legal_name ?? null) === legalName && org.code === code) {
    return
  }

  const { data: changed, error: nameError } = await supabase
    .from('organizations')
    .update({ name, legal_name: legalName, ...(code ? { code } : {}) })
    .eq('id', group.organization_id)
    .select('id')
  // 23505 = unique violation: another organization already has this code
  if (nameError?.code === '23505') {
    throw new UserFacingError('Another organization already uses that address code.')
  }
  if (nameError) throw new UserFacingError(nameError.message)
  // RLS matching 0 rows is silent (recurring finding #1)
  if (!changed?.length) {
    throw new UserFacingError('Only a platform administrator can change these names.')
  }
}

function sameFlags(
  current: Record<string, unknown> | null | undefined,
  next: Record<string, boolean>
): boolean {
  const keys = new Set([...Object.keys(current ?? {}), ...Object.keys(next)])
  for (const key of keys) {
    if ((current?.[key] === true) !== (next[key] === true)) return false
  }
  return true
}

export async function upsertRoleTypeDal(
  supabase: DbClient,
  groupId: string,
  input: {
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
): Promise<void> {
  const { id, ...fields } = input

  const { error } = id
    ? await supabase
        .from('role_types')
        .update({ ...fields, group_id: groupId })
        .eq('id', id)
    : await supabase.from('role_types').insert({ ...fields, group_id: groupId })

  if (error) throw new UserFacingError(error.message)
}

export async function deleteRoleTypeDal(supabase: DbClient, id: string): Promise<void> {
  const { error } = await supabase.from('role_types').delete().eq('id', id)
  if (error) throw new UserFacingError(error.message)
}

export async function upsertStatusDefinitionDal(
  supabase: DbClient,
  groupId: string,
  input: {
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
): Promise<void> {
  const { id, ...fields } = input

  const { error } = id
    ? await supabase
        .from('status_definitions')
        .update({ ...fields, group_id: groupId, is_base: false })
        .eq('id', id)
    : await supabase
        .from('status_definitions')
        .insert({ ...fields, group_id: groupId, is_base: false })

  if (error) throw new UserFacingError(error.message)
}

export async function deleteStatusDefinitionDal(supabase: DbClient, id: string): Promise<void> {
  const { data: sd } = await supabase
    .from('status_definitions')
    .select('is_base')
    .eq('id', id)
    .single()
  if (sd?.is_base) throw new UserFacingError('Cannot delete base status')

  const { error } = await supabase.from('status_definitions').delete().eq('id', id)
  if (error) throw new UserFacingError(error.message)
}

export type PositionFields = {
  title: string
  type: string
  permission_level: string
  officer_selection: string
  has_budget: boolean
  has_committee: boolean
}

/** Group, slug and core-office link of the group's positions. */
export async function getPositionKeysDal(
  supabase: DbClient,
  groupId: string
): Promise<{ id: string; slug: string; is_locked: boolean; system_role_id: string | null }[]> {
  const { data } = await supabase
    .from('positions')
    .select('id, slug, is_locked, system_role_id')
    .eq('group_id', groupId)
  return (data ?? []).map((p) => ({ ...p, is_locked: p.is_locked === true }))
}

export async function createPositionDal(
  supabase: DbClient,
  groupId: string,
  fields: PositionFields & { slug: string; display_order: number }
): Promise<void> {
  const { error } = await untyped(supabase)
    .from('positions')
    .insert({ ...fields, group_id: groupId })
  if (error) throw new UserFacingError(positionError(error))
}

export async function updatePositionDal(
  supabase: DbClient,
  groupId: string,
  id: string,
  fields: PositionFields
): Promise<void> {
  const { data, error } = await untyped(supabase)
    .from('positions')
    .update(fields)
    .eq('id', id)
    .eq('group_id', groupId)
    .select('id')
  if (error) throw new UserFacingError(positionError(error))
  if (!data?.length) throw new UserFacingError('That position could not be changed.')
}

export async function deletePositionDal(
  supabase: DbClient,
  groupId: string,
  id: string
): Promise<void> {
  const { data, error } = await supabase
    .from('positions')
    .delete()
    .eq('id', id)
    .eq('group_id', groupId)
    .select('id')
  if (error) throw new UserFacingError(positionError(error))
  if (!data?.length) throw new UserFacingError('That position could not be deleted.')
}

/** Sets up one core office: links an existing position, or adds the office. */
export async function setCoreOfficeDal(
  supabase: DbClient,
  groupId: string,
  roleSlug: string,
  positionId: string | null
): Promise<void> {
  const { error } = await untyped(supabase).rpc('set_core_office', {
    p_group_id: groupId,
    p_role_slug: roleSlug,
    p_position_id: positionId,
  })
  if (error) throw new UserFacingError(positionError(error))
}

function positionError(error: { code?: string; message: string }): string {
  if (error.code === '23503') {
    return 'This position has been held by someone or leads a subgroup, so it has to stay.'
  }
  if (error.code === '23505') {
    return /core office/.test(error.message)
      ? error.message
      : 'There is already a position or subgroup with that name.'
  }
  return error.message
}

// ── Term Definitions ──────────────────────────────────────────────────────────

export async function upsertTermDefinitionDal(
  supabase: DbClient,
  groupId: string,
  input: {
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
): Promise<void> {
  const { id, ...fields } = input

  const { error } = id
    ? await supabase
        .from('term_definitions')
        .update({ ...fields, group_id: groupId })
        .eq('id', id)
    : await supabase.from('term_definitions').insert({ ...fields, group_id: groupId })

  if (error) throw new UserFacingError(error.message)
}

export async function deleteTermDefinitionDal(supabase: DbClient, id: string): Promise<void> {
  const { count } = await supabase
    .from('terms')
    .select('id', { count: 'exact', head: true })
    .eq('definition_id', id)

  if (count && count > 0) {
    throw new UserFacingError('Cannot delete a term definition that has terms created from it')
  }

  const { error } = await supabase.from('term_definitions').delete().eq('id', id)
  if (error) throw new UserFacingError(error.message)
}

// ── Terms ─────────────────────────────────────────────────────────────────────

export async function createTermDal(
  supabase: DbClient,
  groupId: string,
  input: {
    definition_id: string
    name: string
    year: number
    starts_on: string
    ends_on: string
  }
): Promise<void> {
  const { data: def } = await supabase
    .from('term_definitions')
    .select('has_elections, has_budget, has_rollover, has_rush, officer_selection')
    .eq('id', input.definition_id)
    .single()

  if (!def) throw new UserFacingError('Term definition not found')

  const { error } = await supabase.from('terms').insert({
    group_id: groupId,
    definition_id: input.definition_id,
    name: input.name,
    year: input.year,
    starts_on: input.starts_on,
    ends_on: input.ends_on,
    status: 'upcoming',
    has_elections: def.has_elections ?? true,
    has_budget: def.has_budget ?? true,
    has_rollover: def.has_rollover ?? true,
    has_rush: def.has_rush ?? false,
    officer_selection: def.officer_selection ?? 'elected',
  })

  if (error) throw new UserFacingError(error.message)
}

export async function activateTermDal(
  supabase: DbClient,
  groupId: string,
  termId: string
): Promise<void> {
  const { error: deactivateError } = await supabase
    .from('terms')
    .update({ status: 'completed' })
    .eq('group_id', groupId)
    .eq('status', 'active')

  if (deactivateError) throw new UserFacingError(deactivateError.message)

  const { error } = await supabase
    .from('terms')
    .update({ status: 'active' })
    .eq('id', termId)
    .eq('group_id', groupId)

  if (error) throw new UserFacingError(error.message)
}
