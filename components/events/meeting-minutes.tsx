'use client'

import { Check, Eye, Lock, Users, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import {
  endMeeting,
  publishMinutes,
  saveMinutes,
  setMeetingTimes,
  setMinutesTaker,
  setRollCallTaken,
  unpublishMinutes,
} from '@/actions/meetings.action'
import { MotionLine, MotionRecorder } from '@/components/events/meeting-motions'
import {
  AddCorrectionButton,
  ApprovalRecorder,
  CorrectionsList,
} from '@/components/events/minutes-approval'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { EventWithCategory } from '@/dal/events'
import { useOrg } from '@/lib/context/org-context'
import {
  formatInZone,
  isoToZonedDateTime,
  zonedDateTimeToIso,
  zoneShortLabel,
} from '@/lib/utils/dates'
import {
  inTheRoom,
  MAX_ITEM_OUTCOME,
  MAX_RELEASED_NOTE,
  MAX_SECTION_NOTES,
  type MeetingMinutes,
  type MinutesSection,
  meetingTimesProblem,
  minutesReaders,
  minutesToSave,
  publishDeadline,
  quorum,
  quorumShare,
  rollCallLine,
  sectionHasContent,
  timedNames,
} from '@/lib/utils/minutes'
import {
  approvalTag,
  approvedHereLine,
  type MinutesRef,
  notPublishedLine,
} from '@/lib/utils/minutes-approval'
import { deadlineNotice } from '@/lib/utils/minutes-deadline'
import { type MeetingMotions, motionRecorded } from '@/lib/utils/motions'

const CARD = 'rounded-2xl border border-border bg-card'
const TAG = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap'
const NUMBER =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-background text-xs font-semibold text-muted-foreground tabular-nums'
const ERROR =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
const TEXTAREA = `${FIELD_INPUT} min-h-[76px] resize-y leading-relaxed`

const ClosedTag = () => (
  <span className={`${TAG} bg-foreground text-background inline-flex items-center gap-1`}>
    <Lock size={11} />
    Closed
  </span>
)

type Result = { success: boolean; error?: string }

function useClock(tz: string) {
  const time = (iso: string) => formatInZone(iso, tz, { hour: 'numeric', minute: '2-digit' })
  const day = (iso: string | Date) =>
    formatInZone(typeof iso === 'string' ? iso : iso.toISOString(), tz, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
  /** "March 3", for a meeting named in a sentence */
  const date = (iso: string) => formatInZone(iso, tz, { month: 'long', day: 'numeric' })
  return { time, day, date }
}

function EventHeader({
  event,
  tag,
  children,
}: {
  event: EventWithCategory
  tag: React.ReactNode
  children?: React.ReactNode
}) {
  const { chapterTimeZone: tz } = useOrg()
  const when = `${formatInZone(event.starts_at, tz, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })} ${zoneShortLabel(tz, new Date(event.starts_at))}`
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            {event.title}
          </h1>
          {tag}
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          {[event.event_categories?.name, when, event.location].filter(Boolean).join(' · ')}
        </p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

/** The roll call as one line, with whether there is a quorum. */
function RollCall({ minutes }: { minutes: MeetingMinutes }) {
  const { effectiveSettings, chapterTimeZone: tz } = useOrg()
  const { time } = useClock(tz)
  const a = minutes.attendance ?? { members: 0, present: [], excused: [] }
  const late = minutes.arrivals?.late ?? []
  const left = minutes.arrivals?.left ?? []
  // A quorum is who is in the room now: those who left no longer count.
  const q = quorum(inTheRoom(minutes), a.members, quorumShare(effectiveSettings))
  return (
    <div>
      <p className="text-sm text-foreground">
        {rollCallLine(a.present.length, a.excused.length, a.members)}
      </p>
      {late.length > 0 && (
        <p className="text-[13px] text-muted-foreground">Arrived late: {timedNames(late, time)}</p>
      )}
      {left.length > 0 && (
        <p className="text-[13px] text-muted-foreground">Left: {timedNames(left, time)}</p>
      )}
      <p
        className={`mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-semibold ${q.met ? 'text-success' : 'text-destructive'}`}
      >
        {q.met ? <Check size={14} /> : <X size={14} />}
        {q.met ? 'Quorum met' : 'No quorum'} ({q.needed} needed
        {left.length > 0 ? `, ${q.present} in the room` : ''})
      </p>
    </div>
  )
}

/** The note-taker's screen: the draft minutes of a meeting that has started. */
export function MinutesEditor({
  event,
  minutes,
  groupName,
  closedReaders,
  agendaHref,
  attendanceHref,
  motions = null,
  notPublished = [],
  eventsHref = '',
}: {
  /** the group's events address, to link the minutes waiting for approval */
  eventsHref?: string
  event: EventWithCategory
  minutes: MeetingMinutes
  /** the motions of this meeting and the members present to pick from */
  motions?: MeetingMotions | null
  /** earlier meetings whose minutes were not published in time to be approved here */
  notPublished?: MinutesRef[]
  groupName: string
  /** who reads closed sections, e.g. "members with the status Active" */
  closedReaders: string
  agendaHref: string
  attendanceHref: string | null
}) {
  const router = useRouter()
  const { chapterTimeZone: tz } = useOrg()
  const { time, day, date } = useClock(tz)
  const [isPending, startTransition] = useTransition()
  const [sections, setSections] = useState<MinutesSection[]>(minutes.sections ?? [])
  const [dirty, setDirty] = useState(false)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState<'times' | 'taker' | 'publish' | 'end' | null>(null)
  const latest = useRef(sections)
  latest.current = sections

  const ended = minutes.adjourned_at !== null
  const due = publishDeadline(minutes.adjourned_at, minutes.publish_days ?? 0)
  const notice = deadlineNotice(
    minutes.deadline ??
      (due
        ? { due_at: due.toISOString(), passed_on: false, presiding: [], i_preside: false }
        : null),
    day
  )
  const readers = minutesReaders(minutes, groupName)
  const hasClosed = sections.some((s) => s.is_closed)
  // Sections with nothing in them: a decided motion or an approval counts as something.
  const empty = sections.filter(
    (s) =>
      s.kind !== 'roll_call' &&
      !s.hidden &&
      !sectionHasContent(s) &&
      !s.items.some((i) => motionRecorded(motions?.motions[i.id])) &&
      !(s.kind === 'approval' && (minutes.approval?.approved_here?.length ?? 0) > 0)
  )

  async function saveNow(): Promise<boolean> {
    setSaving(true)
    const result = await saveMinutes({ eventId: event.id, sections: minutesToSave(latest.current) })
    setSaving(false)
    if (!result.success) {
      setError(result.error ?? 'The draft did not save. Please try again.')
      return false
    }
    setError('')
    setDirty(false)
    setSavedAt(new Date())
    return true
  }

  // The draft saves itself a moment after the typing stops.
  // biome-ignore lint/correctness/useExhaustiveDependencies: saveNow reads the latest text through a ref
  useEffect(() => {
    if (!dirty) return
    const timer = setTimeout(() => void saveNow(), 2500)
    return () => clearTimeout(timer)
  }, [dirty, sections])

  // Leaving with unsaved text asks first.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function patch(id: string, change: Partial<MinutesSection>) {
    setSections((list) => list.map((s) => (s.id === id ? { ...s, ...change } : s)))
    setDirty(true)
  }
  function patchItem(sectionId: string, itemId: string, outcome: string) {
    setSections((list) =>
      list.map((s) =>
        s.id === sectionId
          ? { ...s, items: s.items.map((i) => (i.id === itemId ? { ...i, outcome } : i)) }
          : s
      )
    )
    setDirty(true)
  }

  /** Saves the draft first, so a step never runs on top of unsaved text. */
  function step(action: () => Promise<Result>, after?: () => void) {
    setError('')
    startTransition(async () => {
      if (dirty && !(await saveNow())) return
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      after?.()
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <EventHeader
        event={event}
        tag={
          ended ? (
            <span className={`${TAG} bg-muted text-muted-foreground`}>Draft minutes</span>
          ) : (
            <span className={`${TAG} bg-success/15 text-success`}>Meeting in progress</span>
          )
        }
      >
        <span className="text-[13px] text-muted-foreground" aria-live="polite">
          {saving
            ? 'Saving…'
            : dirty
              ? 'Not saved yet'
              : savedAt
                ? `Draft saved ${time(savedAt.toISOString())}`
                : ''}
        </span>
        {!ended && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setDialog('end')}
            className={`${PILL} ${PILL_QUIET} disabled:opacity-60`}
          >
            End meeting
          </button>
        )}
      </EventHeader>

      <div className="max-w-[900px] space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand/5 px-5 py-4">
          <Eye size={18} className="mt-0.5 shrink-0 text-brand" />
          <div className="text-sm text-foreground">
            <p>
              <span className="font-semibold">These minutes will be readable by {readers}.</span>
              {hasClosed && ` Closed sections will be readable by ${closedReaders} only.`}
            </p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              Record what was done, not what was said: reports given, motions, and results. Nobody
              else sees this draft until you publish it.
            </p>
          </div>
        </div>

        {error && <p className={ERROR}>{error}</p>}

        <div
          className={`${CARD} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3.5 text-sm`}
        >
          <p className="text-foreground">
            <span className="text-muted-foreground">Called to order</span>{' '}
            <span className="font-semibold">
              {minutes.called_to_order_at ? time(minutes.called_to_order_at) : ''}
            </span>
            <span className="mx-2 text-muted-foreground">·</span>
            <span className="text-muted-foreground">Adjourned</span>{' '}
            <span className="font-semibold">
              {minutes.adjourned_at ? time(minutes.adjourned_at) : 'not yet'}
            </span>
            <span className="mx-2 text-muted-foreground">·</span>
            <span className="text-muted-foreground">Minutes by</span>{' '}
            <span className="font-semibold">
              {minutes.note_taker?.name ?? minutes.minutes_by ?? 'the presiding officer'}
            </span>
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-brand">
            <button type="button" onClick={() => setDialog('times')} className="hover:underline">
              Correct the times
            </button>
            {minutes.can_assign && (
              <button type="button" onClick={() => setDialog('taker')} className="hover:underline">
                Hand over
              </button>
            )}
            <Link href={agendaHref} className="hover:underline">
              Change sections
            </Link>
          </div>
        </div>

        {sections.map((s, index) => (
          <section key={s.id} className={`${CARD} overflow-hidden`}>
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-5 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className={NUMBER}>{index + 1}</span>
                <h2 className="truncate text-sm font-semibold text-foreground">{s.title}</h2>
                {s.is_closed && <ClosedTag />}
              </div>
              {s.kind !== 'general' && (
                <span className="text-xs font-semibold text-muted-foreground">Always open</span>
              )}
            </div>
            {s.is_closed && !s.hidden && (
              <p className="border-b border-border bg-muted/60 px-5 py-2.5 text-[13px] text-foreground">
                Closed section: readable by {closedReaders} only. Everyone else sees that a closed
                session was held, and only what you choose to release below.
              </p>
            )}
            {s.hidden ? (
              <div className="flex items-start gap-3 p-5">
                <Lock size={16} className="mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-[13px] text-muted-foreground">
                  Closed section: readable by {closedReaders} only, so it is not shown to you. What
                  was written here stays as it is, and it is written by the person taking the
                  minutes or someone who was there.
                  {s.released_note?.trim() ? ` Released: ${s.released_note}` : ''}
                </p>
              </div>
            ) : (
              <div className="space-y-4 p-5">
                {s.kind === 'roll_call' && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 max-w-[560px]">
                      <RollCall minutes={minutes} />
                      <p className="mt-2 text-[13px] text-muted-foreground">
                        {minutes.arrivals?.roll_call_at
                          ? `Roll call taken at ${time(minutes.arrivals.roll_call_at)}. Anyone marked present from now on is recorded as arriving late. `
                          : 'When everyone who is here has been marked, record the roll call as taken. Anyone marked present after that arrived late. '}
                        {!ended && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              step(() =>
                                setRollCallTaken({
                                  eventId: event.id,
                                  taken: !minutes.arrivals?.roll_call_at,
                                })
                              )
                            }
                            className="font-semibold text-brand hover:underline"
                          >
                            {minutes.arrivals?.roll_call_at
                              ? 'Reopen the roll call'
                              : 'Roll call taken'}
                          </button>
                        )}
                      </p>
                    </div>
                    {attendanceHref && (
                      <Link href={attendanceHref} className={`${PILL} ${PILL_QUIET} gap-1.5`}>
                        <Users size={14} />
                        Take attendance
                      </Link>
                    )}
                  </div>
                )}
                {s.items.map((item) => {
                  const motion = item.kind === 'motion' ? motions?.motions[item.id] : undefined
                  return (
                    <div key={item.id}>
                      <p className={FIELD_LABEL}>
                        {item.title}
                        {item.kind !== 'topic' && (
                          <span className={`${TAG} ml-2 bg-brand/10 text-brand`}>Vote</span>
                        )}
                      </p>
                      {motion && motions && (
                        <div className="mb-2 mt-1">
                          <MotionRecorder
                            eventId={event.id}
                            itemId={item.id}
                            motion={motion}
                            motions={motions}
                            secretByDefault={s.is_closed}
                            ended={ended}
                          />
                        </div>
                      )}
                      <textarea
                        value={item.outcome ?? ''}
                        maxLength={MAX_ITEM_OUTCOME}
                        aria-label={motion ? `Anything else about ${item.title}` : item.title}
                        placeholder={
                          motion
                            ? 'Anything else to record about this motion (optional)'
                            : item.kind === 'topic'
                              ? 'What was reported or decided'
                              : 'The result of the vote'
                        }
                        onChange={(e) => patchItem(s.id, item.id, e.target.value)}
                        className={TEXTAREA}
                      />
                    </div>
                  )
                })}
                {s.kind === 'approval' && minutes.approval && (
                  <ApprovalRecorder
                    eventId={event.id}
                    approval={minutes.approval}
                    eventsHref={eventsHref}
                    day={date}
                    notPublished={notPublished}
                    ended={ended}
                  />
                )}
                {s.kind !== 'roll_call' && (
                  <label className="block">
                    <span className={FIELD_LABEL}>
                      {s.items.length > 0 || s.kind === 'approval'
                        ? 'Anything else in this section'
                        : 'Notes'}
                    </span>
                    <textarea
                      value={s.notes ?? ''}
                      maxLength={MAX_SECTION_NOTES}
                      placeholder={
                        s.kind === 'approval'
                          ? 'Anything else to record here (optional)'
                          : 'What was reported or decided'
                      }
                      onChange={(e) => patch(s.id, { notes: e.target.value })}
                      className={TEXTAREA}
                    />
                  </label>
                )}
                {s.is_closed && (
                  <label className="block">
                    <span className={FIELD_LABEL}>
                      Released to everyone who can read the minutes
                    </span>
                    <textarea
                      value={s.released_note ?? ''}
                      maxLength={MAX_RELEASED_NOTE}
                      placeholder="Results the body agreed to release, if any. Leave empty to release nothing."
                      onChange={(e) => patch(s.id, { released_note: e.target.value })}
                      className={TEXTAREA}
                    />
                  </label>
                )}
              </div>
            )}
          </section>
        ))}

        <div
          className={`${CARD} flex flex-wrap items-center justify-between gap-4 p-5 ${notice.late ? 'border-warning/50 bg-warning/5' : ''}`}
        >
          <div className="min-w-0 max-w-[640px]">
            <p className="text-sm font-semibold text-foreground">
              {ended ? notice.title : 'End the meeting to publish'}
            </p>
            <p className="text-[13px] text-muted-foreground">
              {ended ? notice.body : 'The minutes need the time the meeting was adjourned.'}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving || isPending || !dirty}
              onClick={() => void saveNow()}
              className={`${PILL} ${PILL_QUIET} disabled:opacity-60`}
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={!ended || isPending}
              onClick={() => setDialog('publish')}
              className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
            >
              Publish minutes
            </button>
          </div>
        </div>
      </div>

      {dialog === 'publish' && (
        <FormDialog
          title="Publish these minutes?"
          description={`They become readable by ${readers}.${hasClosed ? ` Closed sections stay with ${closedReaders}.` : ''}`}
          onClose={() => setDialog(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setDialog(null)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Not yet
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  step(
                    () => publishMinutes({ eventId: event.id }),
                    () => setDialog(null)
                  )
                }
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Publishing…' : 'Publish'}
              </button>
            </>
          }
        >
          <p className="text-sm text-muted-foreground">
            {empty.length > 0
              ? `Nothing is written under: ${empty
                  .map((s) => s.title)
                  .join(', ')}. Those sections will show as having nothing recorded.`
              : 'Every section has something recorded.'}{' '}
            You can take published minutes back to a draft to fix them.
          </p>
        </FormDialog>
      )}
      {dialog === 'end' && (
        <FormDialog
          title="End the meeting?"
          onClose={() => setDialog(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setDialog(null)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Not yet
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  step(
                    () => endMeeting({ eventId: event.id }),
                    () => setDialog(null)
                  )
                }
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Ending…' : 'End meeting'}
              </button>
            </>
          }
        >
          <p className="text-sm text-muted-foreground">
            This records now as the time the meeting was adjourned. You can keep writing the minutes
            afterwards, and correct the time.
          </p>
        </FormDialog>
      )}
      {dialog === 'times' && minutes.called_to_order_at && (
        <TimesDialog
          calledToOrderAt={minutes.called_to_order_at}
          adjournedAt={minutes.adjourned_at}
          busy={isPending}
          onClose={() => setDialog(null)}
          onSave={(calledToOrderAt, adjournedAt) =>
            step(
              () => setMeetingTimes({ eventId: event.id, calledToOrderAt, adjournedAt }),
              () => setDialog(null)
            )
          }
        />
      )}
      {dialog === 'taker' && (
        <HandOverDialog
          minutes={minutes}
          busy={isPending}
          onClose={() => setDialog(null)}
          onSave={(personId) =>
            step(
              () => setMinutesTaker({ eventId: event.id, personId }),
              () => setDialog(null)
            )
          }
        />
      )}
    </div>
  )
}

function TimesDialog({
  calledToOrderAt,
  adjournedAt,
  busy,
  onClose,
  onSave,
}: {
  calledToOrderAt: string
  adjournedAt: string | null
  busy: boolean
  onClose: () => void
  onSave: (calledToOrderAt: string, adjournedAt: string | null) => void
}) {
  const { chapterTimeZone: tz } = useOrg()
  const [start, setStart] = useState(isoToZonedDateTime(calledToOrderAt, tz))
  const [end, setEnd] = useState(adjournedAt ? isoToZonedDateTime(adjournedAt, tz) : '')
  const [problem, setProblem] = useState('')

  function submit() {
    if (!start) {
      setProblem('Enter when the meeting started')
      return
    }
    const startIso = zonedDateTimeToIso(start, tz)
    const endIso = end ? zonedDateTimeToIso(end, tz) : null
    const found = meetingTimesProblem(startIso, endIso)
    if (found) {
      setProblem(found)
      return
    }
    onSave(startIso, endIso)
  }

  return (
    <FormDialog
      title="Meeting times"
      description={`When the meeting was actually called to order and adjourned, in ${zoneShortLabel(tz)}.`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
          >
            Save
          </button>
        </>
      }
    >
      {problem && <p className={ERROR}>{problem}</p>}
      <label className="block">
        <span className={FIELD_LABEL}>Called to order</span>
        <input
          type="datetime-local"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className={FIELD_INPUT}
        />
      </label>
      <label className="block">
        <span className={FIELD_LABEL}>Adjourned</span>
        <input
          type="datetime-local"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          className={FIELD_INPUT}
        />
        <span className="mt-1.5 block text-[13px] text-muted-foreground">
          Leave empty if the meeting is still going on.
        </span>
      </label>
    </FormDialog>
  )
}

/** The presiding officer hands the note-taking of this one meeting to a member. */
export function HandOverDialog({
  minutes,
  busy,
  onClose,
  onSave,
}: {
  minutes: MeetingMinutes
  busy: boolean
  onClose: () => void
  onSave: (personId: string | null) => void
}) {
  const [personId, setPersonId] = useState(minutes.note_taker?.id ?? '')
  const usual = minutes.minutes_by ?? 'The presiding officer'
  return (
    <FormDialog
      title="Who takes the minutes"
      description="For this meeting only. The presiding officer can always write them too."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSave(personId || null)}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
          >
            Save
          </button>
        </>
      }
    >
      <label className="block">
        <span className={FIELD_LABEL}>Minutes taken by</span>
        <select
          value={personId}
          onChange={(e) => setPersonId(e.target.value)}
          className={FIELD_INPUT}
        >
          <option value="">{usual} (as usual)</option>
          {(minutes.members ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
    </FormDialog>
  )
}

/** Published minutes, as a reader sees them. */
export function MinutesView({
  event,
  minutes,
  groupName,
  closedReaders,
  agendaHref,
  motions = null,
  notPublished = [],
  exportHref = '',
}: {
  /** the print and PDF version of these minutes */
  exportHref?: string
  event: EventWithCategory
  minutes: MeetingMinutes
  motions?: MeetingMotions | null
  /** earlier meetings whose minutes were not published in time to be approved here */
  notPublished?: MinutesRef[]
  groupName: string
  closedReaders: string
  agendaHref: string
}) {
  const router = useRouter()
  const { chapterTimeZone: tz, effectiveSettings } = useOrg()
  const { time, day, date } = useClock(tz)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [showNames, setShowNames] = useState(false)
  const sections = minutes.sections ?? []
  const a = minutes.attendance ?? { members: 0, present: [], excused: [] }
  const q = quorum(a.present.length, a.members, quorumShare(effectiveSettings))
  const late = minutes.arrivals?.late ?? []
  const left = minutes.arrivals?.left ?? []
  const approved = approvalTag(minutes.approval)
  const approvedHere = minutes.approval?.approved_here ?? []

  function reopen() {
    setError('')
    startTransition(async () => {
      const result = await unpublishMinutes({ eventId: event.id })
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <EventHeader
        event={event}
        tag={
          <span
            className={`${TAG} ${approved.approved ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}
          >
            {approved.label}
          </span>
        }
      >
        <Link href={agendaHref} className={`${PILL} ${PILL_QUIET}`}>
          View agenda
        </Link>
        {exportHref && (
          <Link href={exportHref} target="_blank" className={`${PILL} ${PILL_QUIET}`}>
            Export PDF
          </Link>
        )}
        {minutes.can_write && approved.approved && <AddCorrectionButton eventId={event.id} />}
        {minutes.can_write && !approved.approved && (
          <button
            type="button"
            disabled={isPending}
            onClick={reopen}
            className={`${PILL} ${PILL_QUIET} disabled:opacity-60`}
          >
            Take back to a draft
          </button>
        )}
      </EventHeader>

      {error && <p className={ERROR}>{error}</p>}

      <article className={`${CARD} max-w-[820px]`}>
        <div className="border-b border-border px-6 py-5">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Minutes</h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {[
              minutes.published_by_name && `Published by ${minutes.published_by_name}`,
              minutes.published_at && day(minutes.published_at),
              `Readable by ${minutesReaders(minutes, groupName)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="mt-2 text-[13px] text-muted-foreground">
            {approved.approved && minutes.approval?.approved_at
              ? `${approved.label} ${
                  minutes.approval.approved_at_event
                    ? `at the meeting of ${date(minutes.approval.approved_at_event.starts_at)}`
                    : `on ${day(minutes.approval.approved_at)}`
                }. They can no longer be changed; corrections are added below, dated.`
              : 'To be approved at the next meeting. If something is wrong, tell the person who took the minutes or raise it then.'}
          </p>
        </div>
        <div className="space-y-7 px-6 py-6 text-sm text-foreground">
          {sections.map((s, index) => (
            <section key={s.id} className="space-y-2">
              <h3 className="flex flex-wrap items-center gap-2.5 text-[15px] font-semibold text-foreground">
                <span className="text-muted-foreground tabular-nums">{index + 1}.</span>
                {s.title}
                {s.is_closed && <ClosedTag />}
              </h3>
              {s.kind === 'roll_call' && (
                <>
                  <p>
                    {minutes.called_to_order_at &&
                      `Called to order at ${time(minutes.called_to_order_at)}. `}
                    {a.present.length} of {a.members} members present, {a.excused.length} excused,{' '}
                    {Math.max(0, a.members - a.present.length - a.excused.length)} absent.{' '}
                    {q.met ? 'Quorum met' : 'No quorum'} ({q.needed} needed).{' '}
                    {a.present.length + a.excused.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowNames((v) => !v)}
                        className="font-semibold text-brand hover:underline"
                      >
                        {showNames ? 'Hide the names' : 'See who'}
                      </button>
                    )}
                  </p>
                  {late.length > 0 && <p>Arrived late: {timedNames(late, time)}.</p>}
                  {left.length > 0 && <p>Left before adjournment: {timedNames(left, time)}.</p>}
                  {showNames && (
                    <div className="space-y-1 text-[13px] text-muted-foreground">
                      {a.present.length > 0 && <p>Present: {a.present.join(', ')}.</p>}
                      {a.excused.length > 0 && <p>Excused: {a.excused.join(', ')}.</p>}
                    </div>
                  )}
                </>
              )}
              {s.hidden ? (
                <div className="flex items-start gap-3 rounded-xl bg-muted/60 px-4 py-3">
                  <Lock size={16} className="mt-0.5 shrink-0 text-muted-foreground" />
                  <p className="text-[13px] text-muted-foreground">
                    A closed session was held. Its notes are readable by {closedReaders}.
                  </p>
                </div>
              ) : (
                <>
                  {s.items
                    .filter((i) => i.outcome?.trim() || motionRecorded(motions?.motions[i.id]))
                    .map((i) => {
                      const motion = motions?.motions[i.id]
                      return (
                        <p key={i.id} className="whitespace-pre-line">
                          <span className="font-semibold">{i.title}.</span>{' '}
                          {motionRecorded(motion) && <MotionLine motion={motion} />} {i.outcome}
                        </p>
                      )
                    })}
                  {s.kind === 'approval' &&
                    approvedHere.map((m) => (
                      <p key={m.event_id} className="whitespace-pre-line">
                        {approvedHereLine(m, date)}
                      </p>
                    ))}
                  {s.kind === 'approval' &&
                    notPublished.map((m) => (
                      <p key={m.event_id}>{notPublishedLine(m, date, true)}</p>
                    ))}
                  {s.notes?.trim() && <p className="whitespace-pre-line">{s.notes}</p>}
                  {s.kind !== 'roll_call' &&
                    !(s.kind === 'approval' && approvedHere.length + notPublished.length > 0) &&
                    !sectionHasContent(s) &&
                    !s.items.some((i) => motionRecorded(motions?.motions[i.id])) && (
                      <p className="text-muted-foreground">Nothing recorded.</p>
                    )}
                </>
              )}
              {s.is_closed && s.released_note?.trim() && (
                <p className="whitespace-pre-line">
                  <span className="font-semibold">Released.</span> {s.released_note}
                </p>
              )}
            </section>
          ))}
          {minutes.adjourned_at && (
            <p className="border-t border-border pt-4 text-[13px] text-muted-foreground">
              Adjourned {time(minutes.adjourned_at)}.
            </p>
          )}
          <CorrectionsList corrections={minutes.approval?.corrections ?? []} day={date} />
        </div>
      </article>
    </div>
  )
}
