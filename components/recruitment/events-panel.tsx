'use client'

import { CalendarDays, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { checkInProspect } from '@/actions/recruitment.action'
import { PILL, PILL_BRAND } from '@/components/home/pill-styles'
import type { EventRow } from '@/dal/events'
import type { ProspectWithCounts, RecruitmentCalendarHours } from '@/dal/recruitment'
import { type CalView, stepAnchor } from '@/lib/utils/calendar-layout'
import { AddEventForm, type NewEventInput } from './events/add-event-form'
import { EventCalendar } from './events/event-calendar'
import { EventCheckIn } from './events/event-check-in'
import { EventList } from './events/event-list'

type Props = {
  events: EventRow[]
  prospects: ProspectWithCounts[]
  canManage: boolean
  canEditCalendar: boolean
  calendarHours: RecruitmentCalendarHours
  onAddEvent: (data: NewEventInput) => void
}

type ViewMode = 'list' | 'calendar'

export function EventsPanel({
  events,
  prospects,
  canManage,
  canEditCalendar,
  calendarHours,
  onAddEvent,
}: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showAddEvent, setShowAddEvent] = useState(false)
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null)
  const [checkInSearch, setCheckInSearch] = useState('')
  const [checkInError, setCheckInError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [calView, setCalView] = useState<CalView>('month')
  // Anchor date for the calendar — the focused day/week/month depending on calView.
  // Starts on today so switching to Week or Day lands on the current week
  const [calRef, setCalRef] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  })

  async function handleCheckIn(eventId: string, prospectId: string) {
    setCheckInError(null)
    const result = await checkInProspect({ eventId, prospectId })
    if (result.success) startTransition(() => router.refresh())
    else setCheckInError('The check-in was not saved. Try again.')
  }

  const eventDetail = (event: EventRow) => (
    <EventCheckIn
      event={event}
      prospects={prospects}
      search={checkInSearch}
      onSearch={setCheckInSearch}
      onCheckIn={handleCheckIn}
      isPending={isPending}
      error={checkInError}
    />
  )

  const empty = (text: string) => (
    <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <CalendarDays size={20} />
      </span>
      <p className="text-[15px] font-semibold text-foreground">No recruitment events yet</p>
      <p className="text-sm text-muted-foreground mt-0.5">{text}</p>
    </div>
  )

  if (events.length === 0 && !canManage) {
    return empty('Once officers schedule events, you can check prospects in here as they arrive.')
  }

  const viewButton = (id: ViewMode, label: string) => (
    <button
      type="button"
      onClick={() => setViewMode(id)}
      aria-pressed={viewMode === id}
      className={`rounded-full px-3.5 py-1 text-[13px] font-semibold transition-colors ${
        viewMode === id
          ? 'bg-card text-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground max-w-prose">
          Open an event to check prospects in as they arrive. Any member can do it, and the counts
          show up on each prospect.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <div className="inline-flex gap-1 rounded-full bg-muted p-1">
            {viewButton('list', 'List')}
            {viewButton('calendar', 'Calendar')}
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowAddEvent(true)}
              className={`${PILL} ${PILL_BRAND} gap-1.5`}
            >
              <Plus size={15} />
              Add event
            </button>
          )}
        </div>
      </div>

      {showAddEvent && (
        <AddEventForm
          onAdd={(data) => {
            onAddEvent(data)
            setShowAddEvent(false)
          }}
          onCancel={() => setShowAddEvent(false)}
        />
      )}

      {events.length === 0 ? (
        empty('Schedule the first one with Add event.')
      ) : viewMode === 'list' ? (
        <EventList
          events={events}
          expandedEvent={expandedEvent}
          onToggle={(id) => setExpandedEvent(expandedEvent === id ? null : id)}
          renderDetail={eventDetail}
        />
      ) : (
        <EventCalendar
          events={events}
          calRef={calRef}
          calView={calView}
          calendarHours={calendarHours}
          canEditCalendar={canEditCalendar}
          onView={setCalView}
          onNav={(delta) => setCalRef((d) => stepAnchor(d, calView, delta))}
          onToday={() => {
            const now = new Date()
            setCalRef(new Date(now.getFullYear(), now.getMonth(), now.getDate()))
          }}
          onPickDay={(date) => {
            setCalRef(date)
            setCalView('day')
          }}
          expandedEvent={expandedEvent}
          onSelect={(id) => setExpandedEvent(expandedEvent === id ? null : id)}
          renderDetail={eventDetail}
        />
      )}
    </div>
  )
}
