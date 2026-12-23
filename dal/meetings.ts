import type { SupabaseClient } from '@supabase/supabase-js'
import { notifyMinutesReminders } from '@/dal/notification-triggers'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import type { AgendaVoteOptions, MeetingAgenda } from '@/lib/utils/agenda'
import type { AgendaRequests } from '@/lib/utils/agenda-requests'
import type { CategoryMinutes, MeetingTemplate, TemplateSection } from '@/lib/utils/meetings'
import type { MeetingArrivals, MeetingMinutes } from '@/lib/utils/minutes'
import type { MinutesApproval, MinutesWaiting } from '@/lib/utils/minutes-approval'
import type { MinutesDeadline, ReminderKind } from '@/lib/utils/minutes-deadline'
import type { MeetingMotions } from '@/lib/utils/motions'
import type {
  SaveMeetingAgendaInput,
  SaveMeetingTemplateInput,
  SaveMinutesInput,
  UpdateCategoryMinutesInput,
} from '@/lib/validations/meetings'

/*
 * Phase 21.1: meeting templates and minutes settings. Migration
 * 20261221000019 is not in the generated types until `npm run types:db` is
 * re-run.
 * TODO: drop `untyped` once types.ts is regenerated.
 */
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/** The database's own wording is written for people: pass it on. */
function refusal(error: { message: string }, fallback: string): UserFacingError {
  return new UserFacingError(
    error.message.includes('row-level security') ? fallback : error.message
  )
}

type TemplateRow = Omit<MeetingTemplate, 'sections'>
type SectionRow = TemplateSection & { template_id: string; position: number }

/** The built-in template and every template of the group, archived ones included. */
export async function getMeetingTemplatesDal(
  supabase: DbClient,
  groupId: string
): Promise<MeetingTemplate[]> {
  const { data: templates } = await untyped(supabase)
    .from('meeting_templates')
    .select('id, group_id, name, archived_at')
    .or(`group_id.is.null,group_id.eq.${groupId}`)
    .order('name')
  const rows = (templates ?? []) as TemplateRow[]
  if (rows.length === 0) return []
  const { data: sections } = await untyped(supabase)
    .from('meeting_template_sections')
    .select('template_id, position, title, kind, is_closed')
    .in(
      'template_id',
      rows.map((t) => t.id)
    )
    .order('position')
  const byTemplate = new Map<string, TemplateSection[]>()
  for (const s of (sections ?? []) as SectionRow[]) {
    const list = byTemplate.get(s.template_id) ?? []
    list.push({ title: s.title, kind: s.kind, is_closed: s.is_closed })
    byTemplate.set(s.template_id, list)
  }
  return rows.map((t) => ({ ...t, sections: byTemplate.get(t.id) ?? [] }))
}

export async function saveMeetingTemplateDal(
  supabase: DbClient,
  groupId: string,
  input: SaveMeetingTemplateInput
): Promise<string> {
  const { data, error } = await untyped(supabase).rpc('save_meeting_template', {
    p_group_id: groupId,
    p_template_id: input.id ?? null,
    p_name: input.name,
    p_sections: input.sections,
  })
  if (error) throw refusal(error, 'Only group admins can change meeting templates')
  return data as string
}

/** The group a template belongs to; null for the built-in one or one that is gone. */
export async function getMeetingTemplateGroupDal(
  supabase: DbClient,
  templateId: string
): Promise<string | null> {
  const { data } = await untyped(supabase)
    .from('meeting_templates')
    .select('group_id')
    .eq('id', templateId)
    .maybeSingle()
  return (data as { group_id: string | null } | null)?.group_id ?? null
}

export async function archiveMeetingTemplateDal(
  supabase: DbClient,
  templateId: string,
  archived: boolean
): Promise<void> {
  const { error } = await untyped(supabase).rpc('archive_meeting_template', {
    p_template_id: templateId,
    p_archived: archived,
  })
  if (error) throw refusal(error, 'Only group admins can change meeting templates')
}

const MINUTES_COLUMNS =
  'id, name, slug, takes_attendance, archived_at, display_order, keeps_minutes, minutes_position_id, minutes_template_id, minutes_audience, minutes_audience_status_ids, minutes_audience_subgroup_id, closed_audience, closed_audience_status_ids, closed_audience_subgroup_id'

/** The minutes settings of every kind of meeting the group still uses. */
export async function getCategoryMinutesDal(
  supabase: DbClient,
  groupId: string
): Promise<CategoryMinutes[]> {
  const { data } = await untyped(supabase)
    .from('event_categories')
    .select(MINUTES_COLUMNS)
    .eq('group_id', groupId)
    .is('archived_at', null)
    .order('display_order')
    .order('name')
  return (data ?? []) as CategoryMinutes[]
}

/** Compare-and-set on the group: an id from another group changes nothing. */
export async function updateCategoryMinutesDal(
  supabase: DbClient,
  groupId: string,
  input: UpdateCategoryMinutesInput
): Promise<void> {
  const { id, ...updates } = input
  const { data, error } = await untyped(supabase)
    .from('event_categories')
    .update(updates)
    .eq('id', id)
    .eq('group_id', groupId)
    .select('id')
  if (error) throw refusal(error, 'Only group admins can change minutes settings')
  if (!data?.length) {
    throw new UserFacingError('That kind of meeting is no longer there. Refresh to see.')
  }
}

// ── Phase 21.2: the agenda (migration 20261221000020) ───────────────────────

/** The agenda as the viewer may see it; null when the event is not theirs to see. */
export async function getMeetingAgendaDal(
  supabase: DbClient,
  eventId: string
): Promise<MeetingAgenda | null> {
  const { data } = await untyped(supabase).rpc('get_meeting_agenda', { p_event_id: eventId })
  return (data as MeetingAgenda | null) ?? null
}

/** The polls and requirement changes an editor can put on the agenda. */
export async function getAgendaVoteOptionsDal(
  supabase: DbClient,
  eventId: string
): Promise<AgendaVoteOptions> {
  const { data } = await untyped(supabase).rpc('get_agenda_vote_options', { p_event_id: eventId })
  return (data as AgendaVoteOptions | null) ?? { polls: [], proposals: [] }
}

/** The ids of the group's events that have an agenda. */
export async function getAgendaEventIdsDal(supabase: DbClient, groupId: string): Promise<string[]> {
  const { data } = await untyped(supabase).rpc('get_agenda_event_ids', { p_group_id: groupId })
  return ((data as string[] | null) ?? []).map(String)
}

export async function saveMeetingAgendaDal(
  supabase: DbClient,
  eventId: string,
  sections: SaveMeetingAgendaInput['sections']
): Promise<void> {
  const { error } = await untyped(supabase).rpc('save_meeting_agenda', {
    p_event_id: eventId,
    p_sections: sections,
  })
  if (error) throw refusal(error, 'The agenda could not be saved')
}

export async function startMeetingAgendaDal(supabase: DbClient, eventId: string): Promise<void> {
  const { error } = await untyped(supabase).rpc('start_meeting_agenda', { p_event_id: eventId })
  if (error) throw refusal(error, 'The agenda could not be started')
}

// ── Phase 21.3: minutes (migration 20261221000021) ──────────────────────────

/** The minutes as the viewer may see them; null when the event is not theirs to see. */
export async function getMeetingMinutesDal(
  supabase: DbClient,
  eventId: string
): Promise<MeetingMinutes | null> {
  const { data } = await untyped(supabase).rpc('get_meeting_minutes', { p_event_id: eventId })
  const minutes = (data as MeetingMinutes | null) ?? null
  if (!minutes?.can_read) return minutes
  const { data: arrivals } = await untyped(supabase).rpc('get_meeting_arrivals', {
    p_event_id: eventId,
  })
  const { data: approval } = await untyped(supabase).rpc('get_minutes_approval', {
    p_event_id: eventId,
  })
  const { data: deadline } = await untyped(supabase).rpc('get_minutes_deadline', {
    p_event_id: eventId,
  })
  return {
    ...minutes,
    arrivals: (arrivals as MeetingArrivals | null) ?? null,
    approval: (approval as MinutesApproval | null) ?? null,
    deadline: (deadline as MinutesDeadline | null) ?? null,
  }
}

/** One of the meeting functions that take only the event. */
async function meetingStep(
  supabase: DbClient,
  fn: 'start_meeting' | 'end_meeting' | 'publish_minutes' | 'unpublish_minutes',
  eventId: string,
  fallback: string
): Promise<void> {
  const { error } = await untyped(supabase).rpc(fn, { p_event_id: eventId })
  if (error) throw refusal(error, fallback)
}

export const startMeetingDal = (supabase: DbClient, eventId: string) =>
  meetingStep(supabase, 'start_meeting', eventId, 'The meeting could not be started')
export const endMeetingDal = (supabase: DbClient, eventId: string) =>
  meetingStep(supabase, 'end_meeting', eventId, 'The meeting could not be ended')
export const publishMinutesDal = (supabase: DbClient, eventId: string) =>
  meetingStep(supabase, 'publish_minutes', eventId, 'The minutes could not be published')
export const unpublishMinutesDal = (supabase: DbClient, eventId: string) =>
  meetingStep(supabase, 'unpublish_minutes', eventId, 'The minutes could not be reopened')

export async function setMeetingTimesDal(
  supabase: DbClient,
  eventId: string,
  calledToOrderAt: string,
  adjournedAt: string | null
): Promise<void> {
  const { error } = await untyped(supabase).rpc('set_meeting_times', {
    p_event_id: eventId,
    p_called_to_order_at: calledToOrderAt,
    p_adjourned_at: adjournedAt,
  })
  if (error) throw refusal(error, 'The times could not be saved')
}

export async function setMinutesTakerDal(
  supabase: DbClient,
  eventId: string,
  personId: string | null
): Promise<void> {
  const { error } = await untyped(supabase).rpc('set_minutes_taker', {
    p_event_id: eventId,
    p_person_id: personId,
  })
  if (error) throw refusal(error, 'The minutes could not be handed over')
}

export async function saveMinutesDal(
  supabase: DbClient,
  eventId: string,
  sections: SaveMinutesInput['sections']
): Promise<void> {
  const { error } = await untyped(supabase).rpc('save_minutes', {
    p_event_id: eventId,
    p_sections: sections,
  })
  if (error) throw refusal(error, 'The minutes could not be saved')
}

export async function setRollCallTakenDal(
  supabase: DbClient,
  eventId: string,
  taken: boolean
): Promise<void> {
  const { error } = await untyped(supabase).rpc('set_roll_call_taken', {
    p_event_id: eventId,
    p_taken: taken,
  })
  if (error) throw refusal(error, 'The roll call could not be saved')
}

// ── Phase 21.3c: requests for agenda time ───────────────────────────────────

/** This meeting's requests as the viewer may see them; null when it takes none. */
export async function getAgendaRequestsDal(
  supabase: DbClient,
  eventId: string
): Promise<AgendaRequests | null> {
  const { data } = await untyped(supabase).rpc('get_agenda_requests', { p_event_id: eventId })
  return (data as AgendaRequests | null) ?? null
}

export async function requestAgendaTimeDal(
  supabase: DbClient,
  eventId: string,
  kind: string,
  title: string,
  note: string | null
): Promise<void> {
  const { error } = await untyped(supabase).rpc('request_agenda_time', {
    p_event_id: eventId,
    p_kind: kind,
    p_title: title,
    p_note: note,
  })
  if (error) throw refusal(error, 'The request could not be sent')
}

export async function withdrawAgendaRequestDal(
  supabase: DbClient,
  requestId: string
): Promise<void> {
  const { error } = await untyped(supabase).rpc('withdraw_agenda_request', {
    p_request_id: requestId,
  })
  if (error) throw refusal(error, 'The request could not be withdrawn')
}

/** Accepts into a section or declines with a reason. Returns who asked and for what. */
export async function decideAgendaRequestDal(
  supabase: DbClient,
  requestId: string,
  accept: boolean,
  sectionId: string | null,
  reason: string | null
): Promise<{ person_id: string; title: string; event_id: string; group_id: string }> {
  const { data, error } = await untyped(supabase).rpc('decide_agenda_request', {
    p_request_id: requestId,
    p_accept: accept,
    p_section_id: sectionId,
    p_reason: reason,
  })
  if (error || !data) throw refusal(error ?? { message: '' }, 'The request could not be answered')
  return data as { person_id: string; title: string; event_id: string; group_id: string }
}

// ── Phase 21.4: motions and votes ───────────────────────────────────────────

/** The motions of a meeting as the viewer may see them; null for outsiders. */
export async function getMeetingMotionsDal(
  supabase: DbClient,
  eventId: string
): Promise<MeetingMotions | null> {
  const { data } = await untyped(supabase).rpc('get_meeting_motions', { p_event_id: eventId })
  return (data as MeetingMotions | null) ?? null
}

export type MotionToSave = {
  wording: string | null
  moved_by: string | null
  seconded_by: string | null
  how: 'voice' | 'counted'
  passing: 'majority' | 'two_thirds'
  votes_for: number | null
  votes_against: number | null
  votes_abstain: number | null
  result: string | null
}

export async function saveMotionDal(
  supabase: DbClient,
  itemId: string,
  motion: MotionToSave
): Promise<void> {
  const { error } = await untyped(supabase).rpc('save_motion', {
    p_item_id: itemId,
    p_motion: motion,
  })
  if (error) throw refusal(error, 'The motion could not be saved')
}

export async function openMotionVoteDal(
  supabase: DbClient,
  itemId: string,
  secret: boolean,
  passing: string
): Promise<void> {
  const { error } = await untyped(supabase).rpc('open_motion_vote', {
    p_item_id: itemId,
    p_secret: secret,
    p_passing: passing,
  })
  if (error) throw refusal(error, 'The vote could not be opened')
}

export async function closeMotionVoteDal(supabase: DbClient, itemId: string): Promise<void> {
  const { error } = await untyped(supabase).rpc('close_motion_vote', { p_item_id: itemId })
  if (error) throw refusal(error, 'The vote could not be closed')
}

export async function cancelMotionVoteDal(supabase: DbClient, itemId: string): Promise<void> {
  const { error } = await untyped(supabase).rpc('cancel_motion_vote', { p_item_id: itemId })
  if (error) throw refusal(error, 'The vote could not be called off')
}

export async function castMotionVoteDal(
  supabase: DbClient,
  itemId: string,
  choice: string
): Promise<void> {
  const { error } = await untyped(supabase).rpc('cast_motion_vote', {
    p_item_id: itemId,
    p_choice: choice,
  })
  if (error) throw refusal(error, 'Your vote could not be recorded')
}

// ── Phase 21.5: approval of the last minutes ────────────────────────────────

export async function approveMinutesDal(
  supabase: DbClient,
  atEventId: string,
  eventId: string,
  corrections: string | null
): Promise<void> {
  const { error } = await untyped(supabase).rpc('approve_minutes', {
    p_at_event_id: atEventId,
    p_event_id: eventId,
    p_corrections: corrections,
  })
  if (error) throw refusal(error, 'The approval could not be recorded')
}

export async function unapproveMinutesDal(
  supabase: DbClient,
  atEventId: string,
  eventId: string
): Promise<void> {
  const { error } = await untyped(supabase).rpc('unapprove_minutes', {
    p_at_event_id: atEventId,
    p_event_id: eventId,
  })
  if (error) throw refusal(error, 'The approval could not be taken back')
}

export async function addMinutesCorrectionDal(
  supabase: DbClient,
  eventId: string,
  body: string
): Promise<void> {
  const { error } = await untyped(supabase).rpc('add_minutes_correction', {
    p_event_id: eventId,
    p_body: body,
  })
  if (error) throw refusal(error, 'The correction could not be saved')
}

// ── Phase 21.6: the publishing deadline ─────────────────────────────────────

/** Everyone who can read a meeting's published minutes; empty unless the caller writes them. */
export async function getMinutesReaderIdsDal(
  supabase: DbClient,
  eventId: string
): Promise<string[]> {
  const { data } = await untyped(supabase).rpc('minutes_reader_ids', { p_event_id: eventId })
  return ((data as string[] | null) ?? []).filter(Boolean)
}

type ReminderRow = {
  event_id: string
  group_id: string
  title: string
  person_id: string
  kind: ReminderKind
}

/**
 * The daily run (service role only): reminds note-takers a day before the
 * deadline, passes late drafts to the presiding officer and keeps reminding
 * until they are published. In the app only; nothing publishes itself.
 */
export async function runMinutesRemindersDal(supabase: DbClient): Promise<number> {
  const { data, error } = await untyped(supabase).rpc('run_minutes_reminders')
  const rows = error ? [] : ((data as ReminderRow[] | null) ?? [])
  if (rows.length > 0) await notifyMinutesReminders(supabase, rows)
  return rows.length
}

/** What the approval item of a meeting is about; null for anyone outside the group. */
export async function getMinutesWaitingDal(
  supabase: DbClient,
  eventId: string
): Promise<MinutesWaiting | null> {
  const { data } = await untyped(supabase).rpc('get_minutes_waiting', { p_event_id: eventId })
  return (data as MinutesWaiting | null) ?? null
}
