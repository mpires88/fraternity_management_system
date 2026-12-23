'use client'

import { ArrowDown, ArrowUp, Lock, Plus, Trash2, Vote } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  saveMeetingAgenda,
  setMinutesTaker,
  startMeeting,
  startMeetingAgenda,
} from '@/actions/meetings.action'
import { AgendaRequestsCard } from '@/components/events/agenda-requests'
import { HandOverDialog } from '@/components/events/meeting-minutes'
import { MeetingVotesCard } from '@/components/events/meeting-motions'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT } from '@/components/ui/form-dialog'
import type { EventWithCategory } from '@/dal/events'
import { useOrg } from '@/lib/context/org-context'
import {
  type MeetingAgenda as Agenda,
  type AgendaItem,
  type AgendaItemKind,
  type AgendaSection,
  type AgendaVoteOptions,
  agendaProblem,
  agendaToSave,
  canMoveSection,
  closedReaders,
  isVote,
  MAX_AGENDA_SECTIONS,
  MAX_ITEM_NOTE,
  MAX_ITEM_TITLE,
  MAX_SECTION_ITEMS,
  plannedVotes,
  voteLabel,
} from '@/lib/utils/agenda'
import type { AgendaRequests } from '@/lib/utils/agenda-requests'
import { formatInZone, zoneShortLabel } from '@/lib/utils/dates'
import { canBeClosed, MAX_SECTION_TITLE, moveSection } from '@/lib/utils/meetings'
import { type MeetingMinutes, minutesStage } from '@/lib/utils/minutes'
import { type MinutesWaiting, notPublishedLine } from '@/lib/utils/minutes-approval'
import type { MeetingMotions } from '@/lib/utils/motions'

const CARD = 'rounded-2xl border border-border bg-card'
const TAG = 'rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap'
const ICON_BUTTON =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors disabled:opacity-30 disabled:hover:bg-transparent'
const NUMBER =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground tabular-nums'
const ERROR =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'

const ClosedTag = () => (
  <span className={`${TAG} bg-foreground text-background inline-flex items-center gap-1`}>
    <Lock size={11} />
    Closed
  </span>
)

const ITEM_KIND_LABELS: Record<AgendaItemKind, string> = {
  topic: 'Discussion',
  motion: 'Vote on a motion',
  poll: 'Vote on a poll',
  proposal: 'Vote on a requirement change',
}

/** Editing state: every section and item carries a key that survives reordering. */
type DraftItem = AgendaItem & { key: string }
type DraftSection = Omit<AgendaSection, 'items'> & { key: string; items: DraftItem[] }

let nextKey = 0
const newKey = () => `new-${nextKey++}`

function toDraft(sections: AgendaSection[]): DraftSection[] {
  return sections.map((s) => ({
    ...s,
    key: s.id ?? newKey(),
    items: s.items.map((i) => ({ ...i, key: i.id ?? newKey() })),
  }))
}

/** A meeting's agenda: everyone in the group reads it, the people who run the meeting edit it. */
export function MeetingAgenda({
  event,
  agenda,
  options,
  groupName,
  attendanceHref,
  minutes,
  minutesHref,
  requests = null,
  motions = null,
  waiting = null,
  eventsHref = '',
}: {
  /** the earlier minutes this meeting is to approve */
  waiting?: MinutesWaiting | null
  /** the group's events address, to link those minutes */
  eventsHref?: string
  event: EventWithCategory
  agenda: Agenda
  /** the polls and requirement changes that can be added; only for editors */
  options: AgendaVoteOptions
  groupName: string
  /** where attendance is taken, for the people who run the event */
  attendanceHref: string | null
  /** where the minutes of this meeting stand, as the viewer may know it */
  minutes: MeetingMinutes | null
  /** the event's own address: the minutes once the meeting has started */
  minutesHref: string
  /** members' requests for time, as the viewer may see them */
  requests?: AgendaRequests | null
  /** the votes open at this meeting, while it is going on */
  motions?: MeetingMotions | null
}) {
  const router = useRouter()
  const { chapterTimeZone: tz } = useOrg()
  const [isPending, startTransition] = useTransition()
  const [draft, setDraft] = useState<DraftSection[] | null>(null)
  const [error, setError] = useState('')
  const [handingOver, setHandingOver] = useState(false)

  const stage = minutes ? minutesStage(minutes) : 'none'
  const canStart =
    agenda.exists && minutes?.can_write === true && (stage === 'none' || stage === 'handed_over')
  const sections = agenda.sections ?? []
  const upcoming = new Date(event.starts_at) > new Date() && !minutes?.called_to_order_at
  const when = `${formatInZone(event.starts_at, tz, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })} ${zoneShortLabel(tz, new Date(event.starts_at))}`
  const readers = closedReaders(agenda, groupName)
  const dateOf = (iso: string) => formatInZone(iso, tz, { month: 'long', day: 'numeric' })

  function run(action: () => Promise<{ success: boolean; error?: string }>, after?: () => void) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not save. Please try again.')
        return
      }
      after?.()
      router.refresh()
    })
  }

  function save() {
    if (!draft) return
    const problem = agendaProblem(draft)
    if (problem) {
      setError(problem)
      return
    }
    run(
      () => saveMeetingAgenda({ eventId: event.id, sections: agendaToSave(draft) }),
      () => setDraft(null)
    )
  }

  const editing = draft !== null

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            {event.title}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {[event.event_categories?.name, when, event.location].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editing ? (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  setDraft(null)
                  setError('')
                }}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={save}
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                {isPending ? 'Saving…' : 'Save agenda'}
              </button>
            </>
          ) : (
            <>
              {agenda.can_edit && agenda.exists && (
                <button
                  type="button"
                  onClick={() => setDraft(toDraft(sections))}
                  className={`${PILL} ${PILL_QUIET}`}
                >
                  Edit agenda
                </button>
              )}
              {attendanceHref && (
                <Link
                  href={attendanceHref}
                  className={`${PILL} ${canStart || stage !== 'none' ? PILL_QUIET : PILL_BRAND}`}
                >
                  Take attendance
                </Link>
              )}
              {canStart && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    run(
                      () => startMeeting({ eventId: event.id }),
                      () => router.push(minutesHref)
                    )
                  }
                  className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
                >
                  Start meeting
                </button>
              )}
              {minutes?.can_write && (stage === 'in_progress' || stage === 'ended') && (
                <Link href={minutesHref} className={`${PILL} ${PILL_BRAND}`}>
                  Back to the minutes
                </Link>
              )}
              {stage === 'published' && minutes?.can_read && (
                <Link href={minutesHref} className={`${PILL} ${PILL_BRAND}`}>
                  Read the minutes
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {error && <p className={ERROR}>{error}</p>}

      {!editing && !minutes?.can_write && stage !== 'none' && stage !== 'handed_over' && (
        <p className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-foreground">
          {stage === 'in_progress' && 'This meeting is in progress.'}
          {stage === 'ended' && 'The meeting has ended. Its minutes are not published yet.'}
          {stage === 'published' &&
            (minutes?.can_read
              ? 'The minutes of this meeting are published.'
              : 'The minutes of this meeting are published for a narrower group.')}
        </p>
      )}

      {!agenda.exists ? (
        <div className={`${CARD} px-5 py-10 text-center`}>
          <p className="text-base font-semibold text-foreground">No agenda yet</p>
          <p className="text-sm text-muted-foreground mt-1">
            {agenda.can_edit
              ? 'Start one from the template for this kind of meeting. You can change it afterwards.'
              : 'The people who run this meeting have not written one.'}
          </p>
          {agenda.can_edit && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => startMeetingAgenda({ eventId: event.id }))}
              className={`${PILL} ${PILL_BRAND} mt-4 disabled:opacity-60`}
            >
              Start the agenda
            </button>
          )}
        </div>
      ) : editing ? (
        <AgendaEditor
          draft={draft}
          setDraft={setDraft}
          options={options}
          readers={readers}
          disabled={isPending}
          onSave={save}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <section className={`${CARD} overflow-hidden`}>
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-base font-semibold tracking-tight text-foreground">Agenda</h2>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                {upcoming
                  ? 'What will be discussed, in order. It may still change before the meeting.'
                  : 'What was on the table, in order.'}
              </p>
            </div>
            <ol className="divide-y divide-border">
              {sections.map((s, i) => (
                <li key={s.id} className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className={NUMBER}>{i + 1}</span>
                    <span className="text-sm font-semibold text-foreground">{s.title}</span>
                    {s.is_closed && <ClosedTag />}
                  </div>
                  {s.is_closed && (
                    <p className="mt-1.5 pl-10 text-[13px] text-muted-foreground">
                      {s.items_hidden
                        ? `A closed part of the meeting. Its agenda is readable by ${readers}.`
                        : `Readable by ${readers} only.`}
                    </p>
                  )}
                  {s.kind === 'approval' &&
                    waiting &&
                    stage !== 'ended' &&
                    stage !== 'published' && (
                      <ul className="mt-2 space-y-1 pl-10 text-sm text-foreground">
                        {waiting.waiting.map((m) => (
                          <li key={m.event_id}>
                            Minutes of {dateOf(m.starts_at)}
                            {m.can_read && (
                              <>
                                {' · '}
                                <Link
                                  href={`${eventsHref}/${m.event_id}`}
                                  className="font-semibold text-brand hover:underline"
                                >
                                  Read them
                                </Link>
                              </>
                            )}
                          </li>
                        ))}
                        {waiting.not_published.map((m) => (
                          <li key={m.event_id} className="text-[13px] text-muted-foreground">
                            {notPublishedLine(m, dateOf, false)}
                          </li>
                        ))}
                      </ul>
                    )}
                  {s.items.length > 0 && (
                    <ul className="mt-2 space-y-2 pl-10">
                      {s.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-col items-start gap-1.5 sm:flex-row sm:justify-between sm:gap-3"
                        >
                          <span className="min-w-0">
                            <span className="block text-sm text-foreground">{item.title}</span>
                            {item.note && (
                              <span className="block text-[13px] text-muted-foreground">
                                {item.note}
                              </span>
                            )}
                            {item.id && requests?.requested_by[item.id] && (
                              <span className="block text-[13px] text-muted-foreground">
                                Requested by {requests.requested_by[item.id]}
                              </span>
                            )}
                          </span>
                          {isVote(item) && (
                            <span
                              className={`${TAG} bg-brand/10 text-brand inline-flex items-center gap-1`}
                            >
                              <Vote size={12} />
                              {voteLabel(item)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </section>

          <aside className="space-y-4">
            {stage === 'in_progress' && <MeetingVotesCard eventId={event.id} motions={motions} />}
            {requests && (
              <AgendaRequestsCard eventId={event.id} requests={requests} sections={sections} />
            )}
            <VotesCard sections={sections} upcoming={!minutes?.called_to_order_at} />
            <div className={`${CARD} p-5 text-sm`}>
              <dl className="space-y-3">
                <div>
                  <dt className="text-[13px] text-muted-foreground">Minutes taken by</dt>
                  <dd className="font-semibold text-foreground">
                    {minutes?.note_taker?.name ?? agenda.minutes_by ?? 'The presiding officer'}
                    {minutes?.note_taker && (
                      <span className="font-normal text-muted-foreground"> (this meeting)</span>
                    )}
                  </dd>
                  {minutes?.can_assign && stage !== 'published' && (
                    <button
                      type="button"
                      onClick={() => setHandingOver(true)}
                      className="mt-1 text-[13px] font-semibold text-brand hover:underline"
                    >
                      Hand to someone else for this meeting
                    </button>
                  )}
                </div>
                <div>
                  <dt className="text-[13px] text-muted-foreground">Closed sections</dt>
                  <dd className="font-semibold text-foreground">Readable by {readers}</dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      )}

      {handingOver && minutes && (
        <HandOverDialog
          minutes={minutes}
          busy={isPending}
          onClose={() => setHandingOver(false)}
          onSave={(personId) =>
            run(
              () => setMinutesTaker({ eventId: event.id, personId }),
              () => setHandingOver(false)
            )
          }
        />
      )}
    </div>
  )
}

function VotesCard({ sections, upcoming }: { sections: AgendaSection[]; upcoming: boolean }) {
  const votes = plannedVotes(sections)
  const hidden = sections.some((s) => s.items_hidden)
  return (
    <div className={`${CARD} p-5`}>
      <h3 className="text-sm font-semibold text-foreground">Votes at this meeting</h3>
      <p className="mt-1 text-[13px] text-muted-foreground">
        {votes.length === 0
          ? upcoming
            ? 'None planned so far.'
            : 'None on the agenda.'
          : upcoming
            ? `${votes.length} planned. Only members marked present can vote.`
            : `${votes.length} on the agenda. Only members marked present vote.`}
        {hidden && ' Closed sections are not counted here.'}
      </p>
      {votes.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm text-foreground">
          {votes.map((v, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list, two votes can share a title
            <li key={i} className="flex flex-wrap items-center gap-2">
              {v.title}
              {v.closed && <ClosedTag />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AgendaEditor({
  draft,
  setDraft,
  options,
  readers,
  disabled,
  onSave,
}: {
  draft: DraftSection[]
  setDraft: (sections: DraftSection[]) => void
  options: AgendaVoteOptions
  readers: string
  disabled: boolean
  onSave: () => void
}) {
  const patchSection = (key: string, patch: Partial<DraftSection>) =>
    setDraft(draft.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  const patchItem = (section: DraftSection, key: string, patch: Partial<DraftItem>) =>
    patchSection(section.key, {
      items: section.items.map((i) => (i.key === key ? { ...i, ...patch } : i)),
    })

  function addItem(section: DraftSection) {
    patchSection(section.key, {
      items: [
        ...section.items,
        {
          key: newKey(),
          id: null,
          title: '',
          note: null,
          kind: 'topic',
          poll_id: null,
          proposal_id: null,
        },
      ],
    })
  }

  function setKind(section: DraftSection, item: DraftItem, kind: AgendaItemKind) {
    patchItem(section, item.key, { kind, poll_id: null, proposal_id: null })
  }

  /** Choosing a poll or a change fills in the title when none was typed. */
  function link(section: DraftSection, item: DraftItem, id: string) {
    const list = item.kind === 'poll' ? options.polls : options.proposals
    const chosen = list.find((o) => o.id === id)
    patchItem(section, item.key, {
      [item.kind === 'poll' ? 'poll_id' : 'proposal_id']: id || null,
      title: item.title.trim() || !chosen ? item.title : chosen.title.slice(0, MAX_ITEM_TITLE),
    })
  }

  return (
    <div className="space-y-4 max-w-[900px]">
      <p className="text-sm text-muted-foreground">
        Everyone in the group can read the agenda. What you put in a closed section is readable by{' '}
        {readers} only.
      </p>

      {draft.map((s, index) => (
        <section key={s.key} className={`${CARD} overflow-hidden`}>
          <div className="flex flex-wrap items-center gap-3 border-b border-border bg-muted/40 px-5 py-3">
            <span className={`${NUMBER} border border-border bg-background`}>{index + 1}</span>
            <input
              aria-label={`Title of section ${index + 1}`}
              value={s.title}
              maxLength={MAX_SECTION_TITLE}
              onChange={(e) => patchSection(s.key, { title: e.target.value })}
              className={`${FIELD_INPUT} flex-1 min-w-[180px] bg-background font-semibold`}
            />
            {canBeClosed(s.kind) ? (
              <label className="inline-flex items-center gap-2 text-[13px] font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={s.is_closed}
                  disabled={s.items_hidden}
                  onChange={(e) => patchSection(s.key, { is_closed: e.target.checked })}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
                <Lock size={13} className="text-muted-foreground" />
                Closed
              </label>
            ) : (
              <span className="text-xs font-semibold text-muted-foreground">Always open</span>
            )}
            <div className="flex items-center">
              <button
                type="button"
                aria-label={`Move ${s.title} up`}
                disabled={!canMoveSection(draft, index, -1)}
                onClick={() => setDraft(moveSection(draft, index, -1))}
                className={ICON_BUTTON}
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                aria-label={`Move ${s.title} down`}
                disabled={!canMoveSection(draft, index, 1)}
                onClick={() => setDraft(moveSection(draft, index, 1))}
                className={ICON_BUTTON}
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                aria-label={`Remove ${s.title}`}
                disabled={s.kind === 'roll_call' || s.items_hidden}
                onClick={() => setDraft(draft.filter((x) => x.key !== s.key))}
                className={ICON_BUTTON}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>

          {s.kind === 'roll_call' ? (
            <p className="px-5 py-4 text-[13px] text-muted-foreground">
              Attendance is taken here, and it shows whether there is a quorum. It always comes
              first.
            </p>
          ) : s.items_hidden ? (
            <p className="px-5 py-4 text-[13px] text-muted-foreground">
              A closed part of the meeting. Its items are readable by {readers} only, so they are
              not shown to you and stay as they are.
            </p>
          ) : (
            <div className="space-y-3 p-5">
              {s.kind === 'approval' && (
                <p className="text-[13px] text-muted-foreground">
                  The minutes of the last meeting are approved here.
                </p>
              )}
              {s.items.map((item, itemIndex) => (
                <div key={item.key} className="rounded-xl border border-border bg-background p-3">
                  <div className="flex items-start gap-2">
                    <div className="grid flex-1 gap-2 md:grid-cols-[minmax(0,1fr)_230px]">
                      <input
                        aria-label="Item"
                        placeholder="What is this item about?"
                        value={item.title}
                        maxLength={MAX_ITEM_TITLE}
                        onChange={(e) => patchItem(s, item.key, { title: e.target.value })}
                        className={FIELD_INPUT}
                      />
                      <select
                        aria-label="Kind of item"
                        value={item.kind}
                        onChange={(e) => setKind(s, item, e.target.value as AgendaItemKind)}
                        className={FIELD_INPUT}
                      >
                        {(Object.keys(ITEM_KIND_LABELS) as AgendaItemKind[]).map((kind) => (
                          <option key={kind} value={kind}>
                            {ITEM_KIND_LABELS[kind]}
                          </option>
                        ))}
                      </select>
                      {(item.kind === 'poll' || item.kind === 'proposal') && (
                        <LinkPicker
                          item={item}
                          options={item.kind === 'poll' ? options.polls : options.proposals}
                          onChange={(id) => link(s, item, id)}
                        />
                      )}
                      <input
                        aria-label="Note"
                        placeholder="A line of detail (optional)"
                        value={item.note ?? ''}
                        maxLength={MAX_ITEM_NOTE}
                        onChange={(e) => patchItem(s, item.key, { note: e.target.value })}
                        className={`${FIELD_INPUT} md:col-span-2`}
                      />
                    </div>
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-label="Move item up"
                        disabled={itemIndex === 0}
                        onClick={() =>
                          patchSection(s.key, { items: moveSection(s.items, itemIndex, -1) })
                        }
                        className={ICON_BUTTON}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Move item down"
                        disabled={itemIndex === s.items.length - 1}
                        onClick={() =>
                          patchSection(s.key, { items: moveSection(s.items, itemIndex, 1) })
                        }
                        className={ICON_BUTTON}
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() =>
                          patchSection(s.key, { items: s.items.filter((x) => x.key !== item.key) })
                        }
                        className={ICON_BUTTON}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {s.items.length < MAX_SECTION_ITEMS && (
                <button
                  type="button"
                  onClick={() => addItem(s)}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
                >
                  <Plus size={14} />
                  Add an item
                </button>
              )}
            </div>
          )}
        </section>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {draft.length < MAX_AGENDA_SECTIONS ? (
          <button
            type="button"
            onClick={() =>
              setDraft([
                ...draft,
                {
                  key: newKey(),
                  id: null,
                  title: '',
                  kind: 'general',
                  is_closed: false,
                  items: [],
                },
              ])
            }
            className={`${PILL} ${PILL_QUIET}`}
          >
            <Plus size={15} />
            Add a section
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={onSave}
          className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
        >
          {disabled ? 'Saving…' : 'Save agenda'}
        </button>
      </div>
    </div>
  )
}

/** Chooses the poll or requirement change an item stands for. */
function LinkPicker({
  item,
  options,
  onChange,
}: {
  item: DraftItem
  options: { id: string; title: string }[]
  onChange: (id: string) => void
}) {
  const current = item.kind === 'poll' ? item.poll_id : item.proposal_id
  const what = item.kind === 'poll' ? 'poll' : 'requirement change'
  // One that was linked earlier and has since closed is no longer offered, but stays chosen.
  const known = options.some((o) => o.id === current)
  return (
    <div className="md:col-span-2">
      <select
        aria-label={`Which ${what}`}
        value={current ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className={FIELD_INPUT}
      >
        <option value="">Choose a {what}…</option>
        {current && !known && <option value={current}>The {what} already chosen</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.title}
          </option>
        ))}
      </select>
      {options.length === 0 && !current && (
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          {item.kind === 'poll'
            ? 'There is no open poll to choose. Create it under Polls first.'
            : 'No requirement change is waiting for approval.'}
        </p>
      )}
    </div>
  )
}
