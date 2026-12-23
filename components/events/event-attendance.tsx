'use client'

import { Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import {
  markAttendance,
  setAttendanceTime,
  startEventCheckin,
  stopEventCheckin,
} from '@/actions/events.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { EventWithCategory } from '@/dal/events'
import { useOrg } from '@/lib/context/org-context'
import { formatInZone, zoneShortLabel } from '@/lib/utils/dates'
import {
  attendanceCounts,
  type EventRoster,
  type RosterMember,
  rosterLine,
} from '@/lib/utils/events'

const CARD = 'rounded-2xl border border-border bg-card'
const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const ROW_ACTION = `${PILL} disabled:opacity-60`

type Filter = 'all' | 'unmarked' | 'present' | 'excused'

/** The officer's screen for one event: who came, who is excused, the check-in code. */
export function EventAttendance({
  event,
  roster,
}: {
  event: EventWithCategory
  roster: EventRoster
}) {
  const router = useRouter()
  const { chapterTimeZone: tz } = useOrg()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [excusing, setExcusing] = useState<RosterMember | null>(null)
  const [reason, setReason] = useState('')

  const counts = attendanceCounts(roster.members)
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return roster.members.filter((m) => {
      if (q && !m.name.toLowerCase().includes(q)) return false
      if (filter === 'unmarked') return m.status === null
      if (filter === 'present') return m.status === 'present'
      if (filter === 'excused') return m.status === 'excused'
      return true
    })
  }, [roster.members, query, filter])
  const unmarkedIds = roster.members.filter((m) => m.status === null).map((m) => m.person_id)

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

  const mark = (personIds: string[], status: 'present' | 'absent') =>
    run(() => markAttendance({ eventId: event.id, personIds, status }))
  const time = (personId: string, what: 'late' | 'left', on: boolean) =>
    run(() => setAttendanceTime({ eventId: event.id, personId, what, on }))

  const when = `${formatInZone(event.starts_at, tz, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })} ${zoneShortLabel(tz, new Date(event.starts_at))}`

  const FILTERS: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'Everyone', count: roster.members.length },
    { id: 'unmarked', label: 'Not marked', count: counts.unmarked },
    { id: 'present', label: 'Present', count: counts.present },
    { id: 'excused', label: 'Excused', count: counts.excused },
  ]

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          {event.title}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {[event.event_categories?.name, when, event.location].filter(Boolean).join(' · ')}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className={`${CARD} grid grid-cols-3 divide-x divide-border`}>
          {[
            { n: counts.present, label: 'Present', tone: 'text-success' },
            { n: counts.excused, label: 'Excused', tone: 'text-foreground' },
            { n: counts.unmarked, label: 'Not marked', tone: 'text-muted-foreground' },
          ].map((s) => (
            <div key={s.label} className="px-5 py-4">
              <p className={`text-[28px] font-semibold leading-none tabular-nums ${s.tone}`}>
                {s.n}
              </p>
              <p className="text-[13px] text-muted-foreground mt-1.5">{s.label}</p>
            </div>
          ))}
        </div>

        <div className={`${CARD} px-5 py-4`}>
          <p className="text-sm font-semibold text-foreground">Member check-in</p>
          {roster.code ? (
            <>
              <p className="mt-2 font-mono text-[34px] font-semibold leading-none tracking-[0.2em] text-foreground">
                {roster.code}
              </p>
              <p className="text-[13px] text-muted-foreground mt-2">
                {roster.checkin_open
                  ? 'Read it out or put it on screen. Members open this event and type it in.'
                  : 'The code works only while the event is going on, from 15 minutes before the start.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => startEventCheckin({ eventId: event.id }))}
                  className={`${ROW_ACTION} ${PILL_QUIET}`}
                >
                  New code
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => stopEventCheckin({ eventId: event.id }))}
                  className={`${ROW_ACTION} ${PILL_QUIET}`}
                >
                  Stop check-in
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-[13px] text-muted-foreground mt-1">
                Members can mark themselves present with a code, while the event is going on. You
                can still change anyone’s mark.
              </p>
              <button
                type="button"
                disabled={isPending}
                onClick={() => run(() => startEventCheckin({ eventId: event.id }))}
                className={`${ROW_ACTION} ${PILL_BRAND} mt-3`}
              >
                Open check-in
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[13px] text-destructive">
          {error}
        </p>
      )}

      <section>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className={`${HEADING} !mb-0`}>Members</h2>
          {unmarkedIds.length > 0 && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => mark(unmarkedIds, 'present')}
              className={`${ROW_ACTION} ${PILL_QUIET}`}
            >
              Mark the other {unmarkedIds.length} present
            </button>
          )}
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap gap-1 rounded-full bg-muted p-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                  filter === f.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {f.label} <span className="tabular-nums font-normal">{f.count}</span>
              </button>
            ))}
          </div>
          <label className="relative min-w-48 flex-1 max-w-xs">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a member"
              aria-label="Find a member"
              className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-3.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </label>
        </div>

        {shown.length === 0 ? (
          <div className={`${CARD} px-5 py-8 text-center text-sm text-muted-foreground`}>
            Nobody here matches.
          </div>
        ) : (
          <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
            {shown.map((m) => (
              <li
                key={m.person_id}
                className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3 md:flex-nowrap md:px-5"
              >
                <MemberAvatar fullName={m.name} size="md" className="shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-foreground truncate">
                    {m.name}
                  </span>
                  <span
                    className={`block text-[13px] md:truncate ${
                      m.status === 'present' ? 'text-success' : 'text-muted-foreground'
                    }`}
                  >
                    {rosterLine(m)}
                    {m.arrived_late_at &&
                      ` · Arrived late ${formatInZone(m.arrived_late_at, tz, { hour: 'numeric', minute: '2-digit' })}`}
                    {m.left_at &&
                      ` · Left ${formatInZone(m.left_at, tz, { hour: 'numeric', minute: '2-digit' })}`}
                  </span>
                </span>
                <span className="flex basis-full flex-wrap items-center gap-2 pl-[50px] md:basis-auto md:pl-0">
                  {roster.meeting_started && m.status === 'present' && (
                    <>
                      <button
                        type="button"
                        disabled={isPending}
                        aria-pressed={Boolean(m.arrived_late_at)}
                        onClick={() => time(m.person_id, 'late', !m.arrived_late_at)}
                        className={`${ROW_ACTION} ${PILL_QUIET}`}
                      >
                        {m.arrived_late_at ? 'Not late' : 'Late'}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        aria-pressed={Boolean(m.left_at)}
                        onClick={() => time(m.person_id, 'left', !m.left_at)}
                        className={`${ROW_ACTION} ${PILL_QUIET}`}
                      >
                        {m.left_at ? 'Came back' : 'Left'}
                      </button>
                    </>
                  )}
                  {m.status !== null && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => mark([m.person_id], 'absent')}
                      className={`${ROW_ACTION} ${PILL_QUIET}`}
                    >
                      Clear
                    </button>
                  )}
                  {m.status !== 'excused' && roster.can_excuse && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        setReason('')
                        setExcusing(m)
                      }}
                      className={`${ROW_ACTION} ${PILL_QUIET}`}
                    >
                      Excuse
                    </button>
                  )}
                  {m.status !== 'present' && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => mark([m.person_id], 'present')}
                      className={`${ROW_ACTION} ${PILL_BRAND}`}
                    >
                      Present
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {!roster.can_excuse && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            Only the presiding officer can excuse an absence from a chapter meeting.
          </p>
        )}
      </section>

      {excusing && (
        <FormDialog
          title={`Excuse ${excusing.name}`}
          description="An excused absence does not count against them. The reason is kept on record."
          onClose={() => setExcusing(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setExcusing(null)}
                className={`${PILL} ${PILL_QUIET}`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending || reason.trim().length < 3}
                onClick={() =>
                  run(
                    () =>
                      markAttendance({
                        eventId: event.id,
                        personIds: [excusing.person_id],
                        status: 'excused',
                        note: reason,
                      }),
                    () => setExcusing(null)
                  )
                }
                className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
              >
                Excuse
              </button>
            </>
          }
        >
          <div>
            <label htmlFor="excuse-reason" className={FIELD_LABEL}>
              Reason
            </label>
            <textarea
              id="excuse-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={FIELD_INPUT}
            />
          </div>
        </FormDialog>
      )}
    </div>
  )
}
