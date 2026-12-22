/*
 * Phase 21.2: the agenda of a meeting. Pure logic; the rules are enforced
 * again by `save_meeting_agenda` in the database.
 */

import { type AudienceChoice, audienceLabel, canBeClosed, type SectionKind } from './meetings'

export const AGENDA_ITEM_KINDS = ['topic', 'motion', 'poll', 'proposal'] as const
export type AgendaItemKind = (typeof AGENDA_ITEM_KINDS)[number]

export const MAX_AGENDA_SECTIONS = 30
export const MAX_SECTION_ITEMS = 40
export const MAX_ITEM_TITLE = 160
export const MAX_ITEM_NOTE = 500

export type AgendaItem = {
  /** null until it is saved */
  id: string | null
  title: string
  note: string | null
  kind: AgendaItemKind
  poll_id: string | null
  proposal_id: string | null
  /** 'draft' | 'published' | 'archived' | 'closed'; null when the poll is gone */
  poll_state?: string | null
  /** 'pending' | 'approved' | 'declined' | 'withdrawn'; null when it is gone */
  proposal_status?: string | null
}

export type AgendaSection = {
  id: string | null
  title: string
  kind: SectionKind
  is_closed: boolean
  /** a closed section the viewer may not read: its items are withheld */
  items_hidden?: boolean
  items: AgendaItem[]
}

type Named = { id: string; name: string }

/** What `get_meeting_agenda` returns. */
export type MeetingAgenda = {
  exists: boolean
  can_edit: boolean
  keeps_minutes: boolean
  can_read_closed?: boolean
  closed_audience?: AudienceChoice
  closed_statuses?: Named[]
  closed_subgroup?: Named | null
  /** the office that takes the minutes; null = the presiding officer */
  minutes_by?: string | null
  sections?: AgendaSection[]
}

/** The polls and requirement changes that can be put on an agenda. */
export type AgendaVoteOptions = {
  polls: { id: string; title: string }[]
  proposals: { id: string; title: string }[]
}

/** Does this item end in a vote. */
export function isVote(item: Pick<AgendaItem, 'kind'>): boolean {
  return item.kind !== 'topic'
}

/** What kind of vote an item is, for its tag. */
export function voteLabel(item: AgendaItem): string | null {
  if (item.kind === 'motion') return 'Vote'
  if (item.kind === 'poll') {
    if (item.poll_state === 'closed') return 'Vote closed'
    return 'Vote in the app'
  }
  if (item.kind === 'proposal') {
    if (item.proposal_status === 'approved') return 'Approved'
    if (item.proposal_status === 'declined') return 'Declined'
    if (item.proposal_status === 'withdrawn') return 'Withdrawn'
    return 'Requirement change'
  }
  return null
}

export type PlannedVote = { title: string; closed: boolean }

/**
 * The votes on an agenda, in order. The items of a closed section the
 * viewer may not read never reach the browser, so they are not listed.
 */
export function plannedVotes(sections: AgendaSection[]): PlannedVote[] {
  return sections.flatMap((s) =>
    s.items.filter(isVote).map((i) => ({ title: i.title, closed: s.is_closed }))
  )
}

/** "members with the status Active", "those who are present", … */
export function closedReaders(agenda: MeetingAgenda, groupName: string): string {
  const choice = agenda.closed_audience ?? {
    audience: 'present',
    status_ids: [],
    subgroup_id: null,
  }
  if (choice.audience === 'present') return 'those who are present'
  return audienceLabel(choice, {
    groupName,
    statuses: agenda.closed_statuses ?? [],
    subgroups: agenda.closed_subgroup ? [agenda.closed_subgroup] : [],
  })
}

/** What is wrong with an agenda as edited, or null. */
export function agendaProblem(sections: AgendaSection[]): string | null {
  if (sections.length === 0) return 'An agenda needs at least one section'
  if (sections.length > MAX_AGENDA_SECTIONS) {
    return `An agenda has ${MAX_AGENDA_SECTIONS} sections at most`
  }
  for (const [index, s] of sections.entries()) {
    if (!s.title.trim()) return 'Every section needs a title'
    if (s.is_closed && !canBeClosed(s.kind)) return `${s.title.trim()} is always open`
    if (s.kind === 'roll_call' && index !== 0) return 'Roll call comes first'
    if (s.kind === 'roll_call' && s.items.length > 0) return 'Roll call has no items'
    if (s.items.length > MAX_SECTION_ITEMS) {
      return `A section has ${MAX_SECTION_ITEMS} items at most`
    }
    for (const item of s.items) {
      if (!item.title.trim()) return `Every item in ${s.title.trim()} needs a title`
      if (item.kind === 'poll' && !item.poll_id) return 'Choose which poll to put on the agenda'
      if (item.kind === 'proposal' && !item.proposal_id) {
        return 'Choose which requirement change to put on the agenda'
      }
    }
  }
  return null
}

/** Can this section be moved up (-1) or down (1): roll call stays on top. */
export function canMoveSection(sections: AgendaSection[], index: number, by: -1 | 1): boolean {
  const target = index + by
  if (target < 0 || target >= sections.length) return false
  return sections[index].kind !== 'roll_call' && sections[target].kind !== 'roll_call'
}

/** The agenda as `save_meeting_agenda` takes it. */
export function agendaToSave(sections: AgendaSection[]) {
  return sections.map((s) => ({
    id: s.id,
    title: s.title.trim(),
    is_closed: s.is_closed,
    items: s.items.map((i) => ({
      id: i.id,
      title: i.title.trim(),
      note: i.note?.trim() ? i.note.trim() : null,
      kind: i.kind,
      poll_id: i.kind === 'poll' ? i.poll_id : null,
      proposal_id: i.kind === 'proposal' ? i.proposal_id : null,
    })),
  }))
}
