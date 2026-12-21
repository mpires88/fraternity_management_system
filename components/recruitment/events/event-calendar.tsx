'use client'

import { ChevronLeft, ChevronRight, Settings, X } from 'lucide-react'
import { useState } from 'react'
import { EventTimeText } from '@/components/ui/zoned-time'
import type { EventRow } from '@/dal/events'
import type { RecruitmentCalendarHours } from '@/dal/recruitment'
import {
  type CalView,
  eventTime,
  hourRange,
  sameDay,
  startOfWeek,
  WEEKDAYS,
} from '@/lib/utils/calendar-layout'
import { CalendarHoursSettings } from './calendar-hours-settings'
import { MonthGrid } from './month-grid'
import { TimeGrid } from './time-grid'

/** Day / week / month calendar with navigation and the selected event's card. */
export function EventCalendar({
  events,
  calRef,
  calView,
  calendarHours,
  canEditCalendar,
  onView,
  onNav,
  onToday,
  onPickDay,
  expandedEvent,
  onSelect,
  renderDetail,
}: {
  events: EventRow[]
  calRef: Date
  calView: CalView
  calendarHours: RecruitmentCalendarHours
  canEditCalendar: boolean
  onView: (view: CalView) => void
  onNav: (delta: number) => void
  onToday: () => void
  onPickDay: (date: Date) => void
  expandedEvent: string | null
  onSelect: (id: string) => void
  renderDetail: (event: EventRow) => React.ReactNode
}) {
  const today = new Date()
  const bounds: [number, number] = [calendarHours.start_hour, calendarHours.end_hour]

  const [showSettings, setShowSettings] = useState(false)

  // Events falling on a given calendar day, sorted by start time
  const eventsOnDay = (date: Date) =>
    events
      .filter((e) => sameDay(new Date(e.starts_at), date))
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))

  // Header title adapts to the active view
  const weekStart = startOfWeek(calRef)
  const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6)
  let title: string
  if (calView === 'month') {
    title = calRef.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  } else if (calView === 'week') {
    const sameMonth = weekStart.getMonth() === weekEnd.getMonth()
    const startText = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const endText = sameMonth
      ? String(weekEnd.getDate())
      : weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    title = `${startText} – ${endText}, ${weekEnd.getFullYear()}`
  } else {
    title = calRef.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const selected = expandedEvent ? events.find((e) => e.id === expandedEvent) : null

  // A small event pill used in the month and week grids
  const eventPill = (event: EventRow) => (
    <button
      key={event.id}
      type="button"
      onClick={() => onSelect(event.id)}
      title={event.title}
      className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium leading-tight transition-colors ${
        expandedEvent === event.id
          ? 'bg-brand text-brand-foreground'
          : 'bg-brand/10 text-brand hover:bg-brand/20'
      }`}
    >
      {eventTime(event.starts_at)} {event.title}
    </button>
  )

  const NAV =
    'flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-full bg-muted p-1">
          {(['day', 'week', 'month'] as CalView[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onView(v)}
              aria-pressed={calView === v}
              className={`rounded-full px-3.5 py-1 text-[13px] font-semibold capitalize transition-colors ${
                calView === v
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onNav(-1)}
            aria-label={`Previous ${calView}`}
            className={NAV}
          >
            <ChevronLeft size={18} />
          </button>
          <h3 className="min-w-[150px] text-center text-sm font-semibold text-foreground">
            {title}
          </h3>
          <button
            type="button"
            onClick={() => onNav(1)}
            aria-label={`Next ${calView}`}
            className={NAV}
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="ml-1 rounded-full border border-border bg-background px-3.5 py-1.5 text-[13px] font-semibold text-foreground hover:bg-accent transition-colors"
          >
            Today
          </button>
          {canEditCalendar && (
            <button
              type="button"
              onClick={() => {
                setShowSettings((v) => !v)
              }}
              aria-label="Calendar hours settings"
              aria-expanded={showSettings}
              title="Calendar hours"
              className={NAV}
            >
              <Settings size={16} />
            </button>
          )}
        </div>
      </div>

      {canEditCalendar && showSettings && (
        <CalendarHoursSettings
          calendarHours={calendarHours}
          onClose={() => setShowSettings(false)}
        />
      )}

      {calView === 'month' && (
        <MonthGrid
          calRef={calRef}
          today={today}
          eventsOnDay={eventsOnDay}
          onPickDay={onPickDay}
          eventPill={eventPill}
        />
      )}

      {calView === 'week' &&
        (() => {
          const days = Array.from(
            { length: 7 },
            (_, i) =>
              new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i)
          )
          const weekEvents = days.flatMap((d) => eventsOnDay(d))
          const [startHour, endHour] = hourRange(weekEvents, bounds)
          return (
            <TimeGrid
              startHour={startHour}
              endHour={endHour}
              expandedEvent={expandedEvent}
              onSelect={onSelect}
              minWidthClass="min-w-[640px]"
              columns={days.map((day, i) => ({
                key: day.toISOString(),
                events: eventsOnDay(day),
                header: (
                  <button
                    type="button"
                    onClick={() => onPickDay(day)}
                    className="flex w-full items-center justify-center gap-1.5 py-2 hover:bg-accent/60 transition-colors"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {WEEKDAYS[i]}
                    </span>
                    <span
                      className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[13px] font-semibold ${
                        sameDay(day, today) ? 'bg-brand text-brand-foreground' : 'text-foreground'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </button>
                ),
              }))}
            />
          )
        })()}

      {calView === 'day' &&
        (() => {
          const dayEvents = eventsOnDay(calRef)
          const [startHour, endHour] = hourRange(dayEvents, bounds)
          return (
            <TimeGrid
              startHour={startHour}
              endHour={endHour}
              expandedEvent={expandedEvent}
              onSelect={onSelect}
              columns={[{ key: 'day', events: dayEvents }]}
            />
          )
        })()}

      {selected && (
        <div className="rounded-2xl border border-border bg-card p-4 md:p-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <div className="text-[15px] font-semibold text-foreground">{selected.title}</div>
              <div className="text-[13px] text-muted-foreground mt-0.5">
                <EventTimeText iso={selected.starts_at} weekday />
                {selected.location && ` · ${selected.location}`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelect(selected.id)}
              aria-label="Close event"
              className={NAV}
            >
              <X size={16} />
            </button>
          </div>
          {renderDetail(selected)}
        </div>
      )}
    </div>
  )
}
