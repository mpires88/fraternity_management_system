/**
 * What appears in the navigation, for one person in one group. Pure — the
 * sidebar (desktop) and the bottom bar (phone) both render from this, so the
 * two can never disagree.
 *
 * Rules:
 *  - A module that is switched off is HIDDEN, not shown locked.
 *  - The phone bottom bar is Home, Checklist, House (when housing is on) and
 *    More. During the group's rush period, Rush joins it automatically.
 *  - Everything not on the bottom bar is reachable from More.
 */

import { todayLocal } from '@/lib/utils/dates'

export type NavKey =
  | 'home'
  | 'requirements'
  | 'events'
  | 'recruitment'
  | 'polls'
  | 'documents'
  | 'members'
  | 'officers'
  | 'subgroups'
  | 'housing'
  | 'budget'
  | 'reimbursements'
  | 'issues'
  | 'oversight'
  | 'admin'
  | 'platform-admin'

export type NavItem = {
  key: NavKey
  label: string
  /** Path under the group base (`/dashboard`), or absolute for platform admin */
  path: string
  absolute?: boolean
}

export type NavSection = { label: string; items: NavItem[] }

export type NavInput = {
  features: Record<string, boolean | undefined> | null | undefined
  isAdmin: boolean
  isPlatformAdmin: boolean
  /** The group's word for recruitment ("Rush", "Recruitment", …) */
  recruitmentLabel?: string
  rushActive: boolean
  /** The group oversees another and this person may see it (18.4) */
  canSeeOversight?: boolean
}

export type Navigation = {
  sections: NavSection[]
  /** Phone bottom bar, left to right. "More" is added by the component. */
  bottom: NavItem[]
  /** Everything else, for the More sheet */
  more: NavItem[]
}

// feature flag that gates each module; modules not listed are always on
const FEATURE_OF: Partial<Record<NavKey, string>> = {
  events: 'events',
  recruitment: 'recruitment',
  members: 'members',
  officers: 'members',
  subgroups: 'subgroups',
  housing: 'house',
  budget: 'budget',
  reimbursements: 'budget',
  issues: 'issues',
}

export function buildNavigation(input: NavInput): Navigation {
  const on = (key: NavKey) => {
    const flag = FEATURE_OF[key]
    return flag === undefined || input.features?.[flag] === true
  }
  const recruitment = input.recruitmentLabel?.trim() || 'Recruitment'

  const all: NavSection[] = [
    { label: 'Overview', items: [{ key: 'home', label: 'Home', path: '/dashboard' }] },
    {
      label: 'Chapter',
      items: [
        { key: 'requirements', label: 'Requirements', path: '/requirements' },
        { key: 'events', label: 'Events', path: '/events' },
        { key: 'recruitment', label: recruitment, path: '/recruitment' },
        { key: 'polls', label: 'Polls', path: '/polls' },
        { key: 'documents', label: 'Documents', path: '/documents' },
      ],
    },
    {
      label: 'Members',
      items: [
        { key: 'members', label: 'Roster', path: '/members' },
        { key: 'officers', label: 'Officers', path: '/officers' },
        { key: 'subgroups', label: 'Subgroups', path: '/subgroups' },
      ],
    },
    {
      label: 'Operations',
      items: [
        { key: 'housing', label: 'Housing', path: '/housing' },
        { key: 'budget', label: 'Budget', path: '/budget' },
        { key: 'reimbursements', label: 'Reimbursements', path: '/reimbursements' },
        { key: 'issues', label: 'Issues', path: '/issues' },
        ...(input.canSeeOversight
          ? [{ key: 'oversight' as const, label: 'Oversight', path: '/oversight' }]
          : []),
      ],
    },
  ]
  if (input.isAdmin) {
    all.push({ label: 'Admin', items: [{ key: 'admin', label: 'Settings', path: '/admin' }] })
  }
  if (input.isPlatformAdmin) {
    all.push({
      label: 'Platform',
      items: [
        { key: 'platform-admin', label: 'Platform Admin', path: '/platform-admin', absolute: true },
      ],
    })
  }

  const sections = all
    .map((s) => ({ ...s, items: s.items.filter((i) => on(i.key)) }))
    .filter((s) => s.items.length > 0)

  const flat = sections.flatMap((s) => s.items)
  const find = (key: NavKey) => flat.find((i) => i.key === key)

  const bottomKeys: NavKey[] = ['home', 'requirements']
  if (input.rushActive) bottomKeys.push('recruitment')
  bottomKeys.push('housing')

  const SHORT: Partial<Record<NavKey, string>> = { requirements: 'Checklist', housing: 'House' }
  const bottom = bottomKeys
    .map(find)
    .filter((i): i is NavItem => i !== undefined)
    .map((i) => ({ ...i, label: SHORT[i.key] ?? i.label }))
  const onBar = new Set(bottom.map((i) => i.key))
  const more = flat.filter((i) => !onBar.has(i.key))

  return { sections, bottom, more }
}

/** Resolves an item to a URL under the group base path. */
export function navHref(item: NavItem, base: string): string {
  return item.absolute ? item.path : `${base}${item.path}`
}

/** Whether this item is the current page. */
export function isNavActive(item: NavItem, base: string, pathname: string | null): boolean {
  if (!pathname) return false
  const href = navHref(item, base)
  return pathname === href || pathname.startsWith(`${href}/`)
}

// ── Rush period ─────────────────────────────────────────────────────────────
// Stored on the group: groups.settings.recruitment = { rush_starts_on,
// rush_ends_on } as YYYY-MM-DD local dates, both inclusive. Set by an admin.

export type RushPeriod = { starts_on: string; ends_on: string }

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function parseRushPeriod(
  settings: Record<string, unknown> | null | undefined
): RushPeriod | null {
  const section = settings?.recruitment
  if (!section || typeof section !== 'object' || Array.isArray(section)) return null
  const { rush_starts_on: start, rush_ends_on: end } = section as Record<string, unknown>
  if (typeof start !== 'string' || typeof end !== 'string') return null
  if (!ISO_DATE.test(start) || !ISO_DATE.test(end) || end < start) return null
  return { starts_on: start, ends_on: end }
}

/** True from the start date through the end date, in the app's local time zone. */
export function isRushPeriod(
  settings: Record<string, unknown> | null | undefined,
  today: string = todayLocal()
): boolean {
  const period = parseRushPeriod(settings)
  return period !== null && today >= period.starts_on && today <= period.ends_on
}

/**
 * Returns the group's settings json with the rush period set or (null)
 * cleared, leaving every other key — including other `recruitment` keys —
 * untouched.
 */
export function withRushPeriod(
  settings: Record<string, unknown> | null | undefined,
  period: RushPeriod | null
): Record<string, unknown> {
  const out: Record<string, unknown> =
    settings && typeof settings === 'object' && !Array.isArray(settings) ? { ...settings } : {}
  const existing = out.recruitment
  const section: Record<string, unknown> =
    existing && typeof existing === 'object' && !Array.isArray(existing)
      ? { ...(existing as Record<string, unknown>) }
      : {}
  delete section.rush_starts_on
  delete section.rush_ends_on
  if (period) {
    section.rush_starts_on = period.starts_on
    section.rush_ends_on = period.ends_on
  }
  if (Object.keys(section).length === 0) delete out.recruitment
  else out.recruitment = section
  return out
}
