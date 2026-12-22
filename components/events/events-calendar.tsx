'use client'

import { ChevronLeft, ChevronRight, ClipboardCheck, Clock, MapPin, Plus } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { checkInToEvent } from '@/actions/events.action'
import { EventFormDialog } from '@/components/events/event-form-dialog'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import type { EventWithCategory } from '@/dal/events'
import { useOrg } from '@/lib/context/org-context'
import { chapterTimeRangeSuffix, deviceTimeZone } from '@/lib/utils/dates'
import {
  type AttendanceStatus,
  canRunCategory,
  checkinOpen,
  creatableCategories,
  type EventAccess,
  type EventCategory,
  myAttendanceLine,
} from '@/lib/utils/events'

type Props = {
  events: EventWithCategory[]
  /** every category of the group, archived ones included */
  categories: EventCategory[]
  /** what the viewer may do with events */
  access: EventAccess
  /** the viewer's own attendance, by event id */
  myAttendance: Record<string, AttendanceStatus>
  /** the events that have an agenda */
  agendaEventIds: string[]
  /** the Events page address, for the attendance screen links */
  baseHref: string
}

type ViewMode = 'week' | 'month' | 'list'

/** Week view: pixels per hour. The viewer picks one; the choice is remembered. */
const DENSITIES = [
  { id: 'roomy', label: 'Roomy', hourHeight: 60 },
  { id: 'medium', label: 'Medium', hourHeight: 44 },
  { id: 'compact', label: 'Compact', hourHeight: 32 },
] as const
type DensityId = (typeof DENSITIES)[number]['id']
const DENSITY_STORAGE_KEY = 'events-week-density'
const DEFAULT_DENSITY: DensityId = 'medium'
/** Tallest the week grid gets before it scrolls. */
const WEEK_MAX_HEIGHT = 620
const START_HOUR = 7
const END_HOUR = 24
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const KIND_COLORS: Record<string, string> = {
  meeting: '#3b82f6',
  social: '#8b5cf6',
  service: '#10b981',
  recruitment: '#f59e0b',
  other: '#6b7280',
}

function getEventColor(event: EventWithCategory): string {
  return event.event_categories?.color ?? KIND_COLORS[event.kind] ?? KIND_COLORS.other
}

function getMonday(d: Date): Date {
  const date = new Date(d)
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + diff)
  date.setHours(0, 0, 0, 0)
  return date
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function formatMonthYear(d: Date): string {
  return d.toLocaleDateString([], { month: 'long', year: 'numeric' })
}

/**
 * " your time (7:00 PM – 9:00 PM ET)" for a viewer whose device is off the
 * chapter's clock; empty otherwise. The calendar is laid out in the device's
 * zone, so that is the zone "your time" refers to here.
 */
function useChapterTimeSuffix(event: EventWithCategory): string {
  const { chapterTimeZone } = useOrg()
  return chapterTimeRangeSuffix(event.starts_at, event.ends_at, deviceTimeZone(), chapterTimeZone)
}

const VIEWS: { id: ViewMode; label: string }[] = [
  { id: 'list', label: 'Upcoming' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
]

const CARD = 'rounded-2xl border border-border bg-card'
const HEADING = 'text-base font-semibold tracking-tight mb-2.5'
const FIELD = 'flex flex-col gap-1'
const FIELD_LABEL = 'px-3.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'
const NAV_BUTTON =
  'w-9 h-9 grid place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors'

export function EventsCalendar({
  events,
  categories,
  access,
  myAttendance,
  agendaEventIds,
  baseHref,
}: Props) {
  const [view, setView] = useState<ViewMode>('list')
  // null = closed, 'new' = a new event, otherwise the event being edited.
  const [formFor, setFormFor] = useState<EventWithCategory | 'new' | null>(null)
  const canCreateIn = creatableCategories(access, categories)
  const inUse = categories.filter((c) => c.archived_at === null)
  // Any day inside the week (Week view) or month (Month view) being shown.
  const [cursor, setCursor] = useState(() => new Date())
  const [selectedEvent, setSelectedEvent] = useState<EventWithCategory | null>(null)
  const [filterCategory, setFilterCategory] = useState<string | null>(null)
  // Dates and times are formatted in the viewer's own zone, which the server
  // cannot know: draw the calendar only once we are in the browser.
  const [mounted, setMounted] = useState(false)
  const [density, setDensity] = useState<DensityId>(DEFAULT_DENSITY)
  useEffect(() => {
    const stored = localStorage.getItem(DENSITY_STORAGE_KEY)
    if (DENSITIES.some((d) => d.id === stored)) setDensity(stored as DensityId)
    setMounted(true)
  }, [])

  function chooseDensity(next: DensityId) {
    setDensity(next)
    localStorage.setItem(DENSITY_STORAGE_KEY, next)
  }
  const hourHeight = DENSITIES.find((d) => d.id === density)?.hourHeight ?? 44

  const filteredEvents = useMemo(() => {
    if (!filterCategory) return events
    return events.filter((e) => e.category_id === filterCategory)
  }, [events, filterCategory])

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  function navigate(delta: number) {
    if (view === 'month') {
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1))
    } else {
      const next = new Date(cursor)
      next.setDate(next.getDate() + delta * 7)
      setCursor(next)
    }
  }

  const weekStart = getMonday(cursor)
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    return d
  })

  const rangeLabel =
    view === 'month'
      ? formatMonthYear(cursor)
      : weekDays[0].getMonth() === weekDays[6].getMonth()
        ? `${weekDays[0].toLocaleDateString([], { month: 'long' })} ${weekDays[0].getDate()} – ${weekDays[6].getDate()}, ${weekDays[6].getFullYear()}`
        : `${weekDays[0].toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${weekDays[6].toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        {/* Phones: New event sits left of the view switch. */}
        <div className="flex items-center gap-2">
          {canCreateIn.length > 0 && (
            <button
              type="button"
              onClick={() => setFormFor('new')}
              aria-label="New event"
              className={`${PILL} ${PILL_BRAND} h-9 shrink-0 gap-1.5 justify-center max-[389px]:w-9 max-[389px]:gap-0 max-[389px]:px-0 md:hidden`}
            >
              <Plus size={15} />
              {/* The narrowest phones have room for the plus sign only. */}
              <span className="max-[389px]:hidden">New event</span>
            </button>
          )}
          <div className="inline-flex gap-1 rounded-full bg-muted p-1">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                aria-pressed={view === v.id}
                className={`rounded-full px-2.5 py-1.5 text-[13px] font-semibold transition-colors md:px-4 md:text-sm ${
                  view === v.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-end gap-3 flex-wrap">
          {canCreateIn.length > 0 && (
            <button
              type="button"
              onClick={() => setFormFor('new')}
              className={`${PILL} ${PILL_BRAND} h-9 gap-1.5 max-md:hidden md:order-last`}
            >
              <Plus size={15} />
              New event
            </button>
          )}
          {view !== 'list' && mounted && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className={NAV_BUTTON}
                aria-label={view === 'month' ? 'Previous month' : 'Previous week'}
              >
                <ChevronLeft size={18} />
              </button>
              <span className="text-sm font-semibold text-foreground min-w-40 text-center tabular-nums">
                {rangeLabel}
              </span>
              <button
                type="button"
                onClick={() => navigate(1)}
                className={NAV_BUTTON}
                aria-label={view === 'month' ? 'Next month' : 'Next week'}
              >
                <ChevronRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => setCursor(new Date())}
                className="ml-1 rounded-full border border-border bg-background px-3.5 py-1.5 text-[13px] font-semibold text-foreground hover:bg-accent transition-colors"
              >
                Today
              </button>
            </div>
          )}
          {view === 'week' && mounted && (
            <label className={FIELD}>
              <span className={FIELD_LABEL}>Density</span>
              <select
                value={density}
                onChange={(e) => chooseDensity(e.target.value as DensityId)}
                className="h-9 text-sm border border-border bg-card rounded-full px-3.5 text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
              >
                {DENSITIES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {/* The category filter is left off phones to keep the toolbar to one row. */}
          {inUse.length > 0 && (
            <label className={`${FIELD} hidden md:flex`}>
              <span className={FIELD_LABEL}>Filter</span>
              <select
                value={filterCategory ?? ''}
                onChange={(e) => setFilterCategory(e.target.value || null)}
                className="h-9 text-sm border border-border bg-card rounded-full px-3.5 text-foreground focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="">All categories</option>
                {inUse.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* Calendar body */}
      {!mounted ? (
        <div className={`${CARD} h-64`} aria-hidden="true" />
      ) : view === 'week' ? (
        <WeekView
          events={filteredEvents}
          weekDays={weekDays}
          today={today}
          hourHeight={hourHeight}
          onSelectEvent={setSelectedEvent}
        />
      ) : view === 'month' ? (
        <MonthView
          events={filteredEvents}
          monthStart={new Date(cursor.getFullYear(), cursor.getMonth(), 1)}
          today={today}
          onSelectEvent={setSelectedEvent}
        />
      ) : (
        <ListView events={filteredEvents} today={today} onSelectEvent={setSelectedEvent} />
      )}

      {/* Event detail popover */}
      {selectedEvent && (
        <EventDetail
          event={selectedEvent}
          myStatus={myAttendance[selectedEvent.id] ?? null}
          canRun={canRunCategory(access, selectedEvent.category_id)}
          agendaHref={
            agendaEventIds.includes(selectedEvent.id) ? `${baseHref}/${selectedEvent.id}` : null
          }
          attendanceHref={`${baseHref}/${selectedEvent.id}?view=attendance`}
          onEdit={() => {
            setFormFor(selectedEvent)
            setSelectedEvent(null)
          }}
          onClose={() => setSelectedEvent(null)}
        />
      )}

      {formFor && (
        <EventFormDialog
          editing={formFor === 'new' ? null : formFor}
          categories={
            formFor === 'new'
              ? canCreateIn
              : // Its own category stays on offer even if the viewer only edits.
                inUse.filter((c) => canRunCategory(access, c.id) || c.id === formFor.category_id)
          }
          onClose={() => setFormFor(null)}
        />
      )}
    </div>
  )
}

function WeekView({
  events,
  weekDays,
  today,
  hourHeight,
  onSelectEvent,
}: {
  events: EventWithCategory[]
  weekDays: Date[]
  today: Date
  hourHeight: number
  onSelectEvent: (e: EventWithCategory) => void
}) {
  const weekStart = weekDays[0]
  const weekEnd = new Date(weekDays[6])
  weekEnd.setHours(23, 59, 59, 999)

  const weekEvents = events.filter((e) => {
    const start = new Date(e.starts_at)
    return start >= weekStart && start <= weekEnd
  })

  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i)

  // Open the grid at the week's first event (an hour of lead-in), not at 7 AM
  // with the evening's events out of sight.
  const scroller = useRef<HTMLDivElement>(null)
  const firstMinutes = weekEvents.reduce((min, e) => {
    const d = new Date(e.starts_at)
    return Math.min(min, d.getHours() * 60 + d.getMinutes())
  }, 17 * 60)
  const weekKey = weekStart.getTime()
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-scroll when the week shown changes
  useEffect(() => {
    if (!scroller.current) return
    scroller.current.scrollTop = Math.max(0, ((firstMinutes - 60) / 60 - START_HOUR) * hourHeight)
  }, [weekKey, firstMinutes, hourHeight])

  return (
    <div className={`${CARD} overflow-hidden`}>
      {/* Day headers */}
      <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-border">
        <div className="border-r border-border" />
        {weekDays.map((day) => {
          const isToday = isSameDay(day, today)
          return (
            <div
              key={day.toISOString()}
              className={`text-center py-2 border-r border-border last:border-r-0 ${
                isToday ? 'bg-brand/5' : ''
              }`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {DAY_NAMES[day.getDay()]}
              </div>
              <div
                className={`text-base font-semibold mt-0.5 w-8 h-8 rounded-full flex items-center justify-center mx-auto tabular-nums ${
                  isToday ? 'bg-brand text-brand-foreground' : 'text-foreground'
                }`}
              >
                {day.getDate()}
              </div>
            </div>
          )
        })}
      </div>

      {/* Time grid */}
      <div
        ref={scroller}
        className="relative overflow-y-auto"
        style={{ maxHeight: `${WEEK_MAX_HEIGHT}px` }}
      >
        <div
          className="grid grid-cols-[56px_repeat(7,1fr)]"
          style={{ height: `${hours.length * hourHeight}px` }}
        >
          {/* Time labels */}
          <div className="relative border-r border-border">
            {hours.map((h) => (
              <div
                key={h}
                className="absolute right-2 text-[11px] text-muted-foreground -translate-y-1/2 tabular-nums"
                style={{ top: `${(h - START_HOUR) * hourHeight}px` }}
              >
                {h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`}
              </div>
            ))}
          </div>

          {/* Day columns */}
          {weekDays.map((day) => {
            const dayEvents = weekEvents.filter((e) => isSameDay(new Date(e.starts_at), day))
            const isToday = isSameDay(day, today)

            return (
              <div
                key={day.toISOString()}
                className={`relative border-r border-border last:border-r-0 ${isToday ? 'bg-brand/[0.02]' : ''}`}
              >
                {/* Hour lines */}
                {hours.map((h) => (
                  <div
                    key={h}
                    className="absolute left-0 right-0 border-t border-border/50"
                    style={{ top: `${(h - START_HOUR) * hourHeight}px` }}
                  />
                ))}

                {/* Event blocks */}
                {dayEvents.map((event) => (
                  <EventBlock
                    key={event.id}
                    event={event}
                    hourHeight={hourHeight}
                    onClick={() => onSelectEvent(event)}
                  />
                ))}
              </div>
            )
          })}
        </div>

        {/* Current time indicator */}
        {weekDays.some((d) => isSameDay(d, today)) && (
          <NowIndicator weekDays={weekDays} today={today} hourHeight={hourHeight} />
        )}
      </div>
    </div>
  )
}

function EventBlock({
  event,
  hourHeight,
  onClick,
}: {
  event: EventWithCategory
  hourHeight: number
  onClick: () => void
}) {
  const start = new Date(event.starts_at)
  const end = event.ends_at ? new Date(event.ends_at) : new Date(start.getTime() + 60 * 60 * 1000)

  const startMinutes = start.getHours() * 60 + start.getMinutes()
  const endMinutes = end.getHours() * 60 + end.getMinutes()
  const durationMinutes = Math.max(endMinutes - startMinutes, 30)

  const topPx = ((startMinutes - START_HOUR * 60) / 60) * hourHeight
  const heightPx = (durationMinutes / 60) * hourHeight

  const color = getEventColor(event)
  const isShort = durationMinutes <= 60

  return (
    <button
      onClick={onClick}
      className="absolute left-1 right-1 flex flex-col justify-start rounded-lg px-2 py-1 text-left overflow-hidden cursor-pointer transition-opacity hover:opacity-80 z-10"
      style={{
        top: `${topPx}px`,
        height: `${heightPx}px`,
        backgroundColor: `color-mix(in oklch, ${color} 14%, var(--card))`,
        borderLeft: `3px solid ${color}`,
      }}
      title={`${event.title}\n${formatTime(start)}–${formatTime(end)}`}
    >
      <div className="text-[12.5px] font-semibold truncate text-foreground">{event.title}</div>
      {!isShort && (
        <div className="text-[11.5px] text-muted-foreground truncate">
          {formatTime(start)} – {formatTime(end)}
        </div>
      )}
    </button>
  )
}

function NowIndicator({
  weekDays,
  today,
  hourHeight,
}: {
  weekDays: Date[]
  today: Date
  hourHeight: number
}) {
  const now = new Date()
  const dayIdx = weekDays.findIndex((d) => isSameDay(d, today))
  if (dayIdx < 0) return null

  const minutes = now.getHours() * 60 + now.getMinutes()
  const topPx = ((minutes - START_HOUR * 60) / 60) * hourHeight
  if (topPx < 0 || topPx > (END_HOUR - START_HOUR) * hourHeight) return null

  const leftPercent = ((dayIdx + 1) / 8) * 100
  const widthPercent = (1 / 8) * 100

  return (
    <div
      className="absolute pointer-events-none z-20"
      style={{
        top: `${topPx}px`,
        left: `${leftPercent}%`,
        width: `${widthPercent}%`,
      }}
    >
      <div className="flex items-center">
        <div className="w-2 h-2 rounded-full bg-red-500 -ml-1" />
        <div className="flex-1 h-px bg-red-500" />
      </div>
    </div>
  )
}

function MonthView({
  events,
  monthStart,
  today,
  onSelectEvent,
}: {
  events: EventWithCategory[]
  monthStart: Date
  today: Date
  onSelectEvent: (e: EventWithCategory) => void
}) {
  const month = monthStart.getMonth()
  const year = monthStart.getFullYear()
  const firstOfMonth = new Date(year, month, 1)
  const startDay = firstOfMonth.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const calendarDays: (Date | null)[] = []
  for (let i = 0; i < startDay; i++) calendarDays.push(null)
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(new Date(year, month, d))
  while (calendarDays.length % 7 !== 0) calendarDays.push(null)

  return (
    <div className={`${CARD} overflow-hidden`}>
      <div className="grid grid-cols-7">
        {DAY_NAMES.map((name) => (
          <div
            key={name}
            className="text-center py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground border-b border-border"
          >
            {name}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {calendarDays.map((day, i) => {
          const dayEvents = day ? events.filter((e) => isSameDay(new Date(e.starts_at), day)) : []
          const isToday = day ? isSameDay(day, today) : false

          return (
            <div
              key={day?.toISOString() ?? `empty-${i}`}
              className={`min-h-[104px] border-b border-r border-border p-1.5 [&:nth-child(7n)]:border-r-0 ${
                !day ? 'bg-muted/30' : isToday ? 'bg-brand/5' : ''
              }`}
            >
              {day && (
                <>
                  <div
                    className={`text-[13px] mb-1 w-6 h-6 rounded-full flex items-center justify-center tabular-nums ${
                      isToday
                        ? 'bg-brand text-brand-foreground font-semibold'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {day.getDate()}
                  </div>
                  {dayEvents.slice(0, 3).map((event) => {
                    const color = getEventColor(event)
                    return (
                      <button
                        key={event.id}
                        onClick={() => onSelectEvent(event)}
                        className="block w-full text-left text-[12px] font-medium text-foreground truncate rounded-md px-1.5 py-0.5 mb-0.5 hover:opacity-80 transition-opacity"
                        style={{
                          backgroundColor: `color-mix(in oklch, ${color} 14%, var(--card))`,
                          borderLeft: `3px solid ${color}`,
                        }}
                      >
                        {event.title}
                      </button>
                    )
                  })}
                  {dayEvents.length > 3 && (
                    <div className="text-[11.5px] text-muted-foreground px-1">
                      +{dayEvents.length - 3} more
                    </div>
                  )}
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ListView({
  events,
  today,
  onSelectEvent,
}: {
  events: EventWithCategory[]
  today: Date
  onSelectEvent: (e: EventWithCategory) => void
}) {
  const sorted = [...events].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
  )
  // An event stays "upcoming" for the whole of its day.
  const weekEnd = new Date(today)
  weekEnd.setDate(weekEnd.getDate() + 7)
  const starts = (e: EventWithCategory) => new Date(e.starts_at)
  const thisWeek = sorted.filter((e) => starts(e) >= today && starts(e) < weekEnd)
  const later = sorted.filter((e) => starts(e) >= weekEnd)
  const past = sorted.filter((e) => starts(e) < today).reverse()

  if (sorted.length === 0) {
    return (
      <div className={`${CARD} px-5 py-4 text-sm text-muted-foreground`}>
        No events on the calendar yet.
      </div>
    )
  }

  const group = (label: string, rows: EventWithCategory[], muted = false) => (
    <section>
      <h2 className={HEADING}>
        {label}{' '}
        <span className="text-[13px] font-medium text-muted-foreground tabular-nums">
          {rows.length}
        </span>
      </h2>
      <ul className={`${CARD} divide-y divide-border overflow-hidden`}>
        {rows.map((event) => (
          <li key={event.id}>
            <ListItem event={event} muted={muted} onClick={() => onSelectEvent(event)} />
          </li>
        ))}
      </ul>
    </section>
  )

  return (
    <div className="space-y-7">
      {thisWeek.length + later.length === 0 && (
        <div className={`${CARD} px-5 py-4 text-sm text-muted-foreground`}>Nothing coming up.</div>
      )}
      {thisWeek.length > 0 && group('Next 7 days', thisWeek)}
      {later.length > 0 && group('Later', later)}
      {past.length > 0 && (
        <details>
          <summary className="text-sm font-medium text-muted-foreground cursor-pointer hover:text-foreground">
            {past.length} past {past.length === 1 ? 'event' : 'events'}
          </summary>
          <div className="mt-4">{group('Past', past, true)}</div>
        </details>
      )}
    </div>
  )
}

function ListItem({
  event,
  muted,
  onClick,
}: {
  event: EventWithCategory
  muted: boolean
  onClick: () => void
}) {
  const start = new Date(event.starts_at)
  const end = event.ends_at ? new Date(event.ends_at) : null
  const color = getEventColor(event)
  const chapterTime = useChapterTimeSuffix(event)

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3.5 w-full px-4 py-3.5 md:px-5 hover:bg-accent/50 transition-colors text-left"
    >
      <span className="w-[52px] h-[52px] rounded-xl bg-muted grid place-items-center shrink-0 text-center leading-none">
        <span>
          <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
            {start.toLocaleDateString([], { month: 'short' })}
          </span>
          <span className="block text-xl font-semibold tabular-nums text-foreground mt-0.5">
            {start.getDate()}
          </span>
        </span>
      </span>
      <span className="flex-1 min-w-0">
        <span
          className={`block text-[15px] font-semibold truncate ${muted ? 'text-muted-foreground' : 'text-foreground'}`}
        >
          {event.title}
        </span>
        <span className="block text-[13px] text-muted-foreground truncate">
          {start.toLocaleDateString([], { weekday: 'long' })} · {formatTime(start)}
          {end && ` – ${formatTime(end)}`}
          {chapterTime}
          {event.location && ` · ${event.location}`}
        </span>
      </span>
      {event.event_categories && (
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground shrink-0">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
          {event.event_categories.name}
        </span>
      )}
    </button>
  )
}

function EventDetail({
  event,
  myStatus,
  canRun,
  agendaHref,
  attendanceHref,
  onEdit,
  onClose,
}: {
  event: EventWithCategory
  myStatus: AttendanceStatus | null
  canRun: boolean
  agendaHref: string | null
  attendanceHref: string
  onEdit: () => void
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [code, setCode] = useState('')
  const [checkedIn, setCheckedIn] = useState(false)
  const [error, setError] = useState('')
  const takesAttendance = event.takes_attendance === true
  const status = checkedIn ? 'present' : myStatus
  const canCheckIn =
    takesAttendance &&
    status !== 'present' &&
    checkinOpen(event.starts_at, event.ends_at, new Date())

  function handleCheckIn(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await checkInToEvent({ eventId: event.id, code })
      if (!result.success) {
        setError(result.error ?? 'That did not work. Please try again.')
        return
      }
      setCheckedIn(true)
      router.refresh()
    })
  }

  const start = new Date(event.starts_at)
  const end = event.ends_at ? new Date(event.ends_at) : null
  const color = getEventColor(event)
  const chapterTime = useChapterTimeSuffix(event)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={event.title}
        className="bg-card border border-border rounded-2xl shadow-xl max-w-md w-full mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 space-y-3.5">
          <div>
            {event.event_categories && (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground mb-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                {event.event_categories.name}
              </span>
            )}
            <h3 className="text-xl font-semibold tracking-tight text-foreground">{event.title}</h3>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock size={14} className="shrink-0" />
            <span>
              {start.toLocaleDateString([], {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
              , {formatTime(start)}
              {end && ` – ${formatTime(end)}`}
              {chapterTime}
            </span>
          </div>

          {event.location && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin size={14} className="shrink-0" />
              <span>{event.location}</span>
            </div>
          )}

          {event.description && (
            <p className="text-sm text-foreground/80 leading-relaxed">{event.description}</p>
          )}

          {takesAttendance && (
            <div className="rounded-xl bg-muted px-3.5 py-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ClipboardCheck size={14} className="shrink-0 text-brand" />
                {canCheckIn
                  ? 'Check in with the code the officer gives out'
                  : myAttendanceLine(status, event.starts_at, new Date())}
              </p>
              {canCheckIn && (
                <form onSubmit={handleCheckIn} className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Check-in code"
                    aria-label="Check-in code"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="h-9 min-w-0 flex-1 rounded-full border border-border bg-card px-3.5 text-sm uppercase tracking-widest text-foreground placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                  <button
                    type="submit"
                    disabled={isPending || code.trim() === ''}
                    className={`${PILL} ${PILL_BRAND} h-9 disabled:opacity-60`}
                  >
                    {isPending ? 'Checking…' : 'Check in'}
                  </button>
                </form>
              )}
              {error && (
                <p role="alert" className="mt-2 text-[13px] text-destructive">
                  {error}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            {canRun && (
              <button type="button" onClick={onEdit} className={`${PILL} ${PILL_QUIET} mr-auto`}>
                Edit
              </button>
            )}
            {canRun && takesAttendance && (
              <Link
                href={attendanceHref}
                className={`${PILL} ${agendaHref ? PILL_QUIET : PILL_BRAND}`}
              >
                Take attendance
              </Link>
            )}
            {agendaHref && (
              <Link href={agendaHref} className={`${PILL} ${PILL_BRAND}`}>
                View agenda
              </Link>
            )}
            <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
