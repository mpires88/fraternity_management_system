/**
 * Platform-admin management of group relationships (user decisions
 * 2026-12-19: only platform admins start, end or remove one). Pure — which
 * changes each stored status allows, and how to say them.
 *
 * Stored statuses (`group_relationships_status_check`): `pending` (on record,
 * grants nothing), `active`, `rejected` (ended or declined — grants nothing).
 */

export type RelationshipStatus = 'pending' | 'active' | 'rejected'

export type RelationshipChange = 'activate' | 'end' | 'remove'

export const RELATIONSHIP_STATUS_LABELS: Record<RelationshipStatus, string> = {
  pending: 'Dormant',
  active: 'Active',
  rejected: 'Ended',
}

export function toRelationshipStatus(status: string | null | undefined): RelationshipStatus {
  return status === 'pending' || status === 'rejected' ? status : 'active'
}

/** The changes offered for a relationship in this status, in display order. */
export function relationshipChanges(status: RelationshipStatus): RelationshipChange[] {
  return status === 'active' ? ['end', 'remove'] : ['activate', 'remove']
}

/** The status a change moves the row to (`remove` deletes it instead). */
export function statusAfter(change: 'activate' | 'end'): 'active' | 'rejected' {
  return change === 'activate' ? 'active' : 'rejected'
}

export function relationshipChangeLabel(
  change: RelationshipChange,
  status: RelationshipStatus
): string {
  if (change === 'remove') return 'Remove'
  if (change === 'end') return 'End'
  return status === 'rejected' ? 'Reactivate' : 'Activate'
}

/** What the change does, in a sentence, for the confirmation step. */
export function describeRelationshipChange(
  change: RelationshipChange,
  r: { parentName: string; childName: string; typeName: string }
): string {
  const link = `${r.parentName} — ${r.typeName.toLowerCase()} — ${r.childName}`
  if (change === 'activate')
    return `Activate "${link}"? ${r.parentName}'s admins and officers will start seeing what this relationship allows of ${r.childName}.`
  if (change === 'end')
    return `End "${link}"? ${r.parentName} immediately stops seeing anything of ${r.childName}. The relationship and its settings stay on record and can be reactivated.`
  return `Remove "${link}" entirely? Its settings (permissions, audience, locked values) are deleted and cannot be recovered.`
}
