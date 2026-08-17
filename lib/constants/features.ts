/**
 * The togglable module catalog. Keys MUST match the sidebar's feature gates
 * (components/layout/app-sidebar). Dashboard, Requirements, Polls, and
 * Documents are always on and not listed. Shared by the group Features tab
 * and the national default-features surface (16.5) so the lists can't drift.
 */
export const FEATURE_CATALOG = [
  { key: 'members', label: 'Members', description: 'Roster and member directory' },
  {
    key: 'subgroups',
    label: 'Subgroups',
    description: 'Committees, candidate classes, and family lines',
  },
  { key: 'events', label: 'Events', description: 'Group event calendar' },
  {
    key: 'recruitment',
    label: 'Recruitment',
    description: 'Prospect pipeline, rush events, and bid votes',
  },
  {
    key: 'budget',
    label: 'Budget & Reimbursements',
    description: 'Budget proposals and member reimbursements',
  },
  { key: 'house', label: 'Housing', description: 'Rooms, occupancy, and the housing lottery' },
  {
    key: 'issues',
    label: 'Issues',
    description: 'Report and triage maintenance and other problems',
  },
] as const
