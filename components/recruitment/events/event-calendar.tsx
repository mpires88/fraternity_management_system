'use client'

import { useState } from 'react'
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
    title = `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${weekEnd.toLocaleDateString(
      'en-US',
      sameMonth
        ? { day: 'numeric', year: 'numeric' }
        : { month: 'short', day: 'numeric', year: 'numeric' }
    )}`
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
      className={`block w-full truncate rounded px-1 py-0.5 text-left text-[11px] leading-tight transition-colors ${
        expandedEvent === event.id
          ? 'bg-primary text-primary-foreground'
          : 'bg-primary/10 text-primary hover:bg-primary/20'
      }`}
    >
      {eventTime(event.starts_at)} {event.title}
    </button>
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <div className="flex items-center gap-2">
          {/* Day / Week / Month toggle */}
          <div className="flex gap-1 rounded-lg bg-muted p-1">
            {(['day', 'week', 'month'] as CalView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onView(v)}
                className={`px-2 py-0.5 text-xs font-medium capitalize rounded-md transition-colors ${
                  calView === v
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToday}
              className="px-2 py-1 text-xs rounded-md text-muted-foreground hover:bg-muted transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onNav(-1)}
              aria-label={`Previous ${calView}`}
              className="p-1 rounded-md text-muted-foreground hover:bg-muted transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => onNav(1)}
              aria-label={`Next ${calView}`}
              className="p-1 rounded-md text-muted-foreground hover:bg-muted transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
          {canEditCalendar && (
            <button
              type="button"
              onClick={() => {
                setShowSettings((v) => !v)
              }}
              aria-label="Calendar hours settings"
              aria-expanded={showSettings}
              title="Calendar hours"
              className="p-1 rounded-md text-muted-foreground hover:bg-muted transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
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
                    className="flex w-full items-center justify-center gap-1.5 py-1.5 hover:bg-muted/60 transition-colors"
                  >
                    <span className="text-xs font-medium text-muted-foreground">{WEEKDAYS[i]}</span>
                    <span
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs ${
                        sameDay(day, today)
                          ? 'bg-primary font-semibold text-primary-foreground'
                          : 'text-foreground'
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
        <div className="rounded-lg border border-border p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <div className="font-medium text-sm">{selected.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {new Date(selected.starts_at).toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                {selected.location && ` · ${selected.location}`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelect(selected.id)}
              aria-label="Close event"
              className="p-1 rounded-md text-muted-foreground hover:bg-muted transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          {renderDetail(selected)}
        </div>
      )}
    </div>
  )
}
