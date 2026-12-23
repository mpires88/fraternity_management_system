/*
 * Phase 21.3: the minutes of a meeting. Pure logic; the rules are enforced
 * by the functions of migration 20261221000021.
 */

import type { AgendaItemKind } from './agenda'
import { type AudienceChoice, audienceLabel, type SectionKind } from './meetings'
import type { EffectiveSettings } from './settings'

export const MAX_SECTION_NOTES = 10000
export const MAX_RELEASED_NOTE = 2000
export const MAX_ITEM_OUTCOME = 4000

import type { MinutesApproval } from './minutes-approval'
import type { MinutesDeadline } from './minutes-deadline'

export type MinutesItem = {
  id: string
  title: string
  /** the agenda's line of detail */
  note: string | null
  kind: AgendaItemKind
  /** what was reported or decided */
  outcome: string | null
}

export type MinutesSection = {
  id: string
  title: string
  kind: SectionKind
  is_closed: boolean
  /** a closed section the viewer may not read: notes and items are withheld */
  hidden: boolean
  notes: string | null
  /** what a closed section lets every reader know */
  released_note: string | null
  items: MinutesItem[]
}

type Named = { id: string; name: string }

/** What `get_meeting_minutes` returns. Everything from `sections` down needs the right to read. */
export type MeetingMinutes = {
  keeps_minutes: boolean
  /** null until the meeting is started or handed to someone */
  status: 'draft' | 'published' | null
  called_to_order_at: string | null
  adjourned_at: string | null
  published_at: string | null
  can_write: boolean
  /** may hand the note-taking to someone else */
  can_assign: boolean
  can_read: boolean
  can_read_closed?: boolean
  publish_days?: number
  minutes_by?: string | null
  note_taker?: Named | null
  published_by_name?: string | null
  audience?: AudienceChoice
  audience_statuses?: Named[]
  audience_subgroup?: Named | null
  attendance?: { members: number; present: string[]; excused: string[] }
  /** when the roll call was taken, who arrived after it and who left early */
  arrivals?: MeetingArrivals | null
  /** whether these minutes are approved, and what this meeting approved */
  approval?: MinutesApproval | null
  /** where the publishing deadline stands; only for whoever writes the minutes */
  deadline?: MinutesDeadline | null
  sections?: MinutesSection[]
  /** the group's members, for handing over; only with `can_assign` */
  members?: Named[]
}

export type TimedName = { name: string; at: string }
export type MeetingArrivals = { roll_call_at: string | null; late: TimedName[]; left: TimedName[] }

export type MinutesStage = 'none' | 'handed_over' | 'in_progress' | 'ended' | 'published'

/** Where the minutes of a meeting stand. */
export function minutesStage(
  m: Pick<MeetingMinutes, 'status' | 'called_to_order_at' | 'adjourned_at'>
): MinutesStage {
  if (m.status === 'published') return 'published'
  if (!m.called_to_order_at) return m.status ? 'handed_over' : 'none'
  return m.adjourned_at ? 'ended' : 'in_progress'
}

/** "everyone in Epsilon Theta Chapter", "members with the status Active", … */
export function minutesReaders(m: MeetingMinutes, groupName: string): string {
  return audienceLabel(m.audience ?? { audience: 'group', status_ids: [], subgroup_id: null }, {
    groupName,
    statuses: m.audience_statuses ?? [],
    subgroups: m.audience_subgroup ? [m.audience_subgroup] : [],
  })
}

/** The share of members a quorum needs, from the group's settings (default one half). */
export function quorumShare(effective: EffectiveSettings | null | undefined): number {
  const value = effective?.['governance.quorum']?.value
  return typeof value === 'number' && value > 0 && value <= 1 ? value : 0.5
}

export type Quorum = { present: number; members: number; needed: number; met: boolean }

/** Whether the roll call makes a quorum: the share of the members, rounded up, at least one. */
export function quorum(present: number, members: number, share: number): Quorum {
  const needed = Math.max(1, Math.ceil(members * share - 1e-9))
  return { present, members, needed, met: members > 0 && present >= needed }
}

/** "32 of 41 present · 3 excused · 6 absent" */
export function rollCallLine(present: number, excused: number, members: number): string {
  const absent = Math.max(0, members - present - excused)
  return [`${present} of ${members} present`, `${excused} excused`, `${absent} absent`].join(' · ')
}

/** When the note-taker's time to publish runs out; null with no deadline or before adjournment. */
export function publishDeadline(adjournedAt: string | null, days: number): Date | null {
  if (!adjournedAt || days <= 0) return null
  return new Date(new Date(adjournedAt).getTime() + days * 86_400_000)
}

/** Has anything been written in a section. */
export function sectionHasContent(s: MinutesSection): boolean {
  return Boolean(s.notes?.trim()) || s.items.some((i) => i.outcome?.trim())
}

/** The minutes as `save_minutes` takes them. */
export function minutesToSave(sections: MinutesSection[]) {
  // A closed section the writer cannot read is not theirs to save.
  return sections
    .filter((s) => !s.hidden)
    .map((s) => ({
      id: s.id,
      notes: s.notes?.trim() ? s.notes : null,
      released_note: s.is_closed && s.released_note?.trim() ? s.released_note : null,
      items: s.items.map((i) => ({ id: i.id, outcome: i.outcome?.trim() ? i.outcome : null })),
    }))
}

/** What is wrong with a pair of recorded times, or null. `now` guards against the future. */
export function meetingTimesProblem(
  calledToOrder: string,
  adjourned: string | null,
  now: Date = new Date()
): string | null {
  const start = new Date(calledToOrder).getTime()
  if (Number.isNaN(start)) return 'Enter when the meeting started'
  const limit = now.getTime() + 5 * 60_000
  if (start > limit) return 'A recorded time cannot be in the future'
  if (adjourned === null) return null
  const end = new Date(adjourned).getTime()
  if (Number.isNaN(end)) return 'Enter when the meeting ended'
  if (end > limit) return 'A recorded time cannot be in the future'
  if (end <= start) return 'The meeting ends after it starts'
  return null
}

/** How many are in the room: marked present and not marked as having left. */
export function inTheRoom(m: Pick<MeetingMinutes, 'attendance' | 'arrivals'>): number {
  return Math.max(0, (m.attendance?.present.length ?? 0) - (m.arrivals?.left.length ?? 0))
}

/** "Alex Rivera (7:25 PM), Ben Okafor (7:40 PM)" */
export function timedNames(list: TimedName[], time: (iso: string) => string): string {
  return list.map((p) => `${p.name} (${time(p.at)})`).join(', ')
}
