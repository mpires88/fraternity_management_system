'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { checkInProspect } from '@/actions/recruitment.action'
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
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [calView, setCalView] = useState<CalView>('month')
  // Anchor date for the calendar — the focused day/week/month depending on calView
  const [calRef, setCalRef] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })

  async function handleCheckIn(eventId: string, prospectId: string) {
    const result = await checkInProspect({ eventId, prospectId })
    if (result.success) startTransition(() => router.refresh())
  }

  const eventDetail = (event: EventRow) => (
    <EventCheckIn
      event={event}
      prospects={prospects}
      search={checkInSearch}
      onSearch={setCheckInSearch}
      onCheckIn={handleCheckIn}
      isPending={isPending}
    />
  )

  if (events.length === 0 && !canManage) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        No recruitment events yet. Once officers schedule rush events, you&apos;ll be able to check
        prospects in here as they arrive.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="text-sm text-muted-foreground max-w-prose">
          Rush week schedule. Open an event to check prospects in as they show up — any member can,
          straight from their phone. Check-in counts feed the pipeline so bid discussions have real
          attendance behind them.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {/* View toggle */}
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'list'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                viewMode === 'calendar'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Calendar
            </button>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowAddEvent(!showAddEvent)}
              className="px-3 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Add Event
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
        <div className="text-center py-12 text-muted-foreground text-sm">
          No recruitment events yet. Click &quot;Add Event&quot; to get started.
        </div>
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
