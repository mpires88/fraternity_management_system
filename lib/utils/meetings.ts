/*
 * Phase 21.1: meeting templates and the minutes settings of a kind of
 * meeting. Pure logic; the database enforces the same rules (migration
 * 20261221000017).
 */

export const BUILT_IN_TEMPLATE_ID = '00000000-0000-0000-0000-0000000000a1'

export const SECTION_KINDS = ['roll_call', 'approval', 'reports', 'general'] as const
export type SectionKind = (typeof SECTION_KINDS)[number]

export const SECTION_KIND_LABELS: Record<SectionKind, string> = {
  roll_call: 'Roll call',
  approval: 'Approval of the last minutes',
  reports: 'Reports',
  general: 'General',
}

export type TemplateSection = { title: string; kind: SectionKind; is_closed: boolean }

export type MeetingTemplate = {
  id: string
  /** null = the built-in template, which every group can use and nobody edits. */
  group_id: string | null
  name: string
  archived_at: string | null
  sections: TemplateSection[]
}

export const MAX_TEMPLATE_SECTIONS = 20
export const MAX_TEMPLATE_NAME = 60
export const MAX_SECTION_TITLE = 80

/** Roll call, approval of the last minutes and reports are always open. */
export function canBeClosed(kind: SectionKind): boolean {
  return kind === 'general'
}

/** What is wrong with a template as typed, or null when it can be saved. */
export function templateProblem(name: string, sections: TemplateSection[]): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Give the template a name'
  if (trimmed.length > MAX_TEMPLATE_NAME) return `Keep the name to ${MAX_TEMPLATE_NAME} characters`
  if (sections.length === 0) return 'Add at least one section'
  if (sections.length > MAX_TEMPLATE_SECTIONS) {
    return `A template has ${MAX_TEMPLATE_SECTIONS} sections at most`
  }
  if (sections.some((s) => !s.title.trim())) return 'Every section needs a title'
  if (sections.some((s) => s.title.trim().length > MAX_SECTION_TITLE)) {
    return `Keep section titles to ${MAX_SECTION_TITLE} characters`
  }
  if (sections.some((s) => s.is_closed && !canBeClosed(s.kind))) {
    return 'Roll call, approval of the last minutes and reports are always open'
  }
  if (sections.filter((s) => s.kind === 'roll_call').length > 1) {
    return 'A template has one roll call'
  }
  if (sections.filter((s) => s.kind === 'approval').length > 1) {
    return 'A template has one approval of the last minutes'
  }
  if (sections.some((s, i) => s.kind === 'roll_call' && i !== 0)) return 'Roll call comes first'
  return null
}

/** "Roll call · Finances · Membership (closed)". */
export function sectionsSummary(sections: TemplateSection[]): string {
  return sections.map((s) => (s.is_closed ? `${s.title} (closed)` : s.title)).join(' · ')
}

/** Moves the section at `index` one place up or down; unchanged at the ends. */
export function moveSection<T>(sections: T[], index: number, by: -1 | 1): T[] {
  const to = index + by
  if (index < 0 || index >= sections.length || to < 0 || to >= sections.length) return sections
  const next = [...sections]
  const [moved] = next.splice(index, 1)
  next.splice(to, 0, moved)
  return next
}

/** The templates a kind of meeting can start from: built-in first, no archived ones. */
export function usableTemplates(templates: MeetingTemplate[]): MeetingTemplate[] {
  return templates
    .filter((t) => t.archived_at === null)
    .sort(
      (a, b) =>
        Number(a.group_id !== null) - Number(b.group_id !== null) || a.name.localeCompare(b.name)
    )
}

// --- Who can read the minutes -------------------------------------------

export const MINUTES_AUDIENCES = ['group', 'statuses', 'subgroup', 'present'] as const
export type MinutesAudience = (typeof MINUTES_AUDIENCES)[number]
/** Closed sections are never open to the whole group. */
export const CLOSED_AUDIENCES = ['statuses', 'subgroup', 'present'] as const
export type ClosedAudience = (typeof CLOSED_AUDIENCES)[number]

export const AUDIENCE_CHOICE_LABELS: Record<MinutesAudience, string> = {
  group: 'Everyone in the group',
  statuses: 'People with certain statuses',
  subgroup: 'Members of a subgroup',
  present: 'Those who were present',
}

export type AudienceChoice = {
  audience: MinutesAudience
  status_ids: string[]
  subgroup_id: string | null
}

type Named = { id: string; name: string }

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * Who an audience is, in words that finish "readable by …": "everyone in
 * Epsilon Theta Chapter", "members with the status Active", "members of
 * Executive Board", "those who were present".
 */
export function audienceLabel(
  choice: AudienceChoice,
  lookups: { groupName: string; statuses: Named[]; subgroups: Named[] }
): string {
  if (choice.audience === 'group') return `everyone in ${lookups.groupName}`
  if (choice.audience === 'present') return 'those who were present'
  if (choice.audience === 'subgroup') {
    const subgroup = lookups.subgroups.find((s) => s.id === choice.subgroup_id)
    return subgroup ? `members of ${subgroup.name}` : 'a subgroup that is no longer there'
  }
  const names = choice.status_ids
    .map((id) => lookups.statuses.find((s) => s.id === id)?.name)
    .filter((n): n is string => Boolean(n))
  if (names.length === 0) return 'statuses that are no longer there'
  return `members with the status ${joinNames(names)}`
}

/** What is wrong with an audience as chosen, or null. */
export function audienceProblem(choice: AudienceChoice): string | null {
  if (choice.audience === 'statuses' && choice.status_ids.length === 0) {
    return 'Choose at least one status'
  }
  if (choice.audience === 'subgroup' && !choice.subgroup_id) return 'Choose a subgroup'
  return null
}

/** The minutes settings of one kind of meeting (columns of `event_categories`). */
export type CategoryMinutes = {
  id: string
  name: string
  slug: string | null
  takes_attendance: boolean
  archived_at: string | null
  display_order: number
  keeps_minutes: boolean
  minutes_position_id: string | null
  minutes_template_id: string | null
  minutes_audience: MinutesAudience
  minutes_audience_status_ids: string[]
  minutes_audience_subgroup_id: string | null
  closed_audience: ClosedAudience
  closed_audience_status_ids: string[]
  closed_audience_subgroup_id: string | null
}

export function openChoice(c: CategoryMinutes): AudienceChoice {
  return {
    audience: c.minutes_audience,
    status_ids: c.minutes_audience_status_ids,
    subgroup_id: c.minutes_audience_subgroup_id,
  }
}

export function closedChoice(c: CategoryMinutes): AudienceChoice {
  return {
    audience: c.closed_audience,
    status_ids: c.closed_audience_status_ids,
    subgroup_id: c.closed_audience_subgroup_id,
  }
}

// --- The publishing deadline --------------------------------------------

/** Days offered in Settings; 0 = no deadline. */
export const PUBLISH_DAY_CHOICES = [1, 3, 7, 14, 0]

export function publishDaysLabel(days: number): string {
  if (days === 0) return 'No deadline'
  if (days === 1) return '1 day'
  if (days === 7) return '1 week'
  if (days === 14) return '2 weeks'
  return `${days} days`
}
