/**
 * Group oversight (Phase 18): what one group may SEE of another through a
 * `group_relationships` edge. Pure module — mirrors the SQL helper
 * `get_my_overseen_group_ids` so the UI can decide which oversight sections
 * to offer without a round trip. The database is the enforcement boundary;
 * this file only predicts it. Keep the two in step.
 *
 *   effective(p) = the relationship TYPE allows p
 *                  AND (p is opt-in ? the relationship switched it on
 *                                   : the relationship has not switched it off)
 *
 * So a per-relationship override can narrow what the type grants, and can
 * switch on an opt-in permission the type allows — it can never exceed the
 * type.
 *
 * WHO in the overseeing group sees it (user decision 2026-12-18, replacing
 * "admins only"): its admins always; its current officers too unless the
 * relationship's `settings.audience` is 'admins'. Oversight is read-only.
 */

export const OVERSIGHT_PERMISSIONS = [
  'can_view_members',
  'can_view_alumni',
  'can_view_leadership',
  'can_view_housing',
  'can_view_documents',
  'can_view_financials',
  'can_view_events',
  'can_view_roster_count',
  'can_view_requirements',
] as const

export type OversightPermission = (typeof OVERSIGHT_PERMISSIONS)[number]

/** Off until the overseeing group's admins switch it on for a relationship. */
export const OPT_IN_OVERSIGHT_PERMISSIONS: readonly OversightPermission[] = [
  'can_view_requirements',
]

export const OVERSIGHT_PERMISSION_LABELS: Record<OversightPermission, string> = {
  can_view_members: 'Member roster',
  can_view_alumni: 'Alumni contact list',
  can_view_leadership: 'Current officers',
  can_view_housing: 'Rooms and housing contracts',
  can_view_documents: 'Documents',
  can_view_financials: 'Budgets and finances',
  can_view_events: 'Events',
  can_view_roster_count: 'Member count',
  can_view_requirements: "Individual members' requirement progress",
}

export type RelationshipLike = {
  status: string | null
  /** `org_relationship_types.default_permissions` */
  typePermissions: unknown
  /** `group_relationships.settings` */
  settings: unknown
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v != null && typeof v === 'object' && !Array.isArray(v)

export function isOptInPermission(permission: OversightPermission): boolean {
  return OPT_IN_OVERSIGHT_PERMISSIONS.includes(permission)
}

/** Whether the relationship TYPE permits this permission at all (the ceiling). */
export function typeAllows(typePermissions: unknown, permission: OversightPermission): boolean {
  return isRecord(typePermissions) && typePermissions[permission] === true
}

export function hasOversightPermission(
  relationship: RelationshipLike,
  permission: OversightPermission
): boolean {
  if (relationship.status !== 'active') return false
  if (!typeAllows(relationship.typePermissions, permission)) return false
  const overrides = isRecord(relationship.settings) ? relationship.settings.permissions : null
  const override = isRecord(overrides) ? overrides[permission] : undefined
  return isOptInPermission(permission) ? override === true : override !== false
}

export function effectiveOversightPermissions(
  relationship: RelationshipLike
): Record<OversightPermission, boolean> {
  const out = {} as Record<OversightPermission, boolean>
  for (const p of OVERSIGHT_PERMISSIONS) out[p] = hasOversightPermission(relationship, p)
  return out
}

/**
 * Applies a switch change to the stored settings json, preserving every other
 * key (`proposed_by`, the 18.6 `values` / `locked` tier). Rejects a permission
 * the type does not allow — the same rule the database applies when reading.
 * Setting a switch back to its default removes the override.
 */
export function setOversightPermission(
  relationship: Pick<RelationshipLike, 'typePermissions' | 'settings'>,
  permission: OversightPermission,
  enabled: boolean
): { ok: true; settings: Record<string, unknown> } | { ok: false; error: string } {
  if (!typeAllows(relationship.typePermissions, permission)) {
    return {
      ok: false,
      error: `This kind of relationship does not allow "${OVERSIGHT_PERMISSION_LABELS[permission]}"`,
    }
  }
  const settings: Record<string, unknown> = isRecord(relationship.settings)
    ? { ...relationship.settings }
    : {}
  const permissions: Record<string, unknown> = isRecord(settings.permissions)
    ? { ...settings.permissions }
    : {}
  const isDefault = isOptInPermission(permission) ? !enabled : enabled
  if (isDefault) delete permissions[permission]
  else permissions[permission] = enabled
  if (Object.keys(permissions).length === 0) delete settings.permissions
  else settings.permissions = permissions
  return { ok: true, settings }
}

/** Who in the overseeing group gets the oversight view. */
export type OversightAudience = 'officers' | 'admins'

export const OVERSIGHT_AUDIENCES: readonly OversightAudience[] = ['officers', 'admins']

export const OVERSIGHT_AUDIENCE_LABELS: Record<OversightAudience, string> = {
  officers: 'Admins and officers',
  admins: 'Admins only',
}

/** `group_relationships.settings.audience` — officers unless narrowed. */
export function oversightAudience(settings: unknown): OversightAudience {
  return isRecord(settings) && settings.audience === 'admins' ? 'admins' : 'officers'
}

/**
 * Whether a person in the overseeing group gets the oversight view of this
 * relationship. Mirrors `get_my_overseen_group_ids`: an officer is someone
 * holding a position in the overseeing group right now.
 */
export function canViewOversight(
  viewer: { isAdmin: boolean; isOfficer: boolean },
  relationship: Pick<RelationshipLike, 'status' | 'settings'>
): boolean {
  if (relationship.status !== 'active') return false
  if (viewer.isAdmin) return true
  return viewer.isOfficer && oversightAudience(relationship.settings) === 'officers'
}

/** Stores the audience, keeping every other key; the default is not stored. */
export function setOversightAudience(
  settings: unknown,
  audience: OversightAudience
): Record<string, unknown> {
  const out: Record<string, unknown> = isRecord(settings) ? { ...settings } : {}
  if (audience === 'officers') delete out.audience
  else out.audience = audience
  return out
}
