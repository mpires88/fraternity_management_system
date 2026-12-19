import type { OversightPermission } from '@/lib/utils/oversight'

/** The sections of the oversight page, in display order. */
export type OversightView = 'roster' | 'officers' | 'housing'

const VIEWS: { key: OversightView; label: string; needs: OversightPermission[] }[] = [
  // the alumni-only list (`can_view_alumni`) is still a roster
  { key: 'roster', label: 'Roster', needs: ['can_view_members', 'can_view_alumni'] },
  { key: 'officers', label: 'Officers', needs: ['can_view_leadership'] },
  { key: 'housing', label: 'Rooms and contracts', needs: ['can_view_housing'] },
]

/** The sections a relationship's permissions open, in order. */
export function oversightViews(
  permissions: Record<OversightPermission, boolean>
): { key: OversightView; label: string }[] {
  return VIEWS.filter((v) => v.needs.some((p) => permissions[p])).map(({ key, label }) => ({
    key,
    label,
  }))
}

/** The requested section if it is open, else the first open one. */
export function pickOversightView(
  permissions: Record<OversightPermission, boolean>,
  requested: string | null | undefined
): OversightView | null {
  const open = oversightViews(permissions)
  return open.find((v) => v.key === requested)?.key ?? open[0]?.key ?? null
}
