'use client'

import { ChevronLeft, ChevronRight, Clock, MapPin } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { CategoryRow, EventWithCategory } from '@/dal/events'

type Props = {
  events: EventWithCategory[]
  categories: CategoryRow[]
}

type ViewMode = 'week' | 'month' | 'list'

const HOUR_HEIGHT = 60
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

export function EventsCalendar({ events, categories }: Props) {
  const [view, setView] = useState<ViewMode>('week')
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [selectedEvent, setSelectedEvent] = useState<EventWithCategory | null>(null)
  const [filterCategory, setFilterCategory] = useState<string | null>(null)

  const filteredEvents = useMemo(() => {
    if (!filterCategory) return events
    return events.filter((e) => e.category_id === filterCategory)
  }, [events, filterCategory])

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  function navigateWeek(delta: number) {
    const next = new Date(weekStart)
    next.setDate(next.getDate() + delta * 7)
    setWeekStart(next)
  }

  function goToToday() {
    setWeekStart(getMonday(new Date()))
  }

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    return d
  })

  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 6)
  weekEnd.setHours(23, 59, 59, 999)

  const weekLabel =
    weekDays[0].getMonth() === weekDays[6].getMonth()
      ? formatMonthYear(weekDays[0])
      : `${weekDays[0].toLocaleDateString([], { month: 'short' })} – ${weekDays[6].toLocaleDateString([], { month: 'short', year: 'numeric' })}`

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Button size="xs" variant="outline" onClick={goToToday}>
            Today
          </Button>
          <div className="flex items-center">
            <Button size="icon-xs" variant="ghost" onClick={() => navigateWeek(-1)}>
              <ChevronLeft size={14} />
            </Button>
            <Button size="icon-xs" variant="ghost" onClick={() => navigateWeek(1)}>
              <ChevronRight size={14} />
            </Button>
          </div>
          <span className="text-sm font-medium text-foreground">{weekLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          {categories.length > 0 && (
            <select
              value={filterCategory ?? ''}
              onChange={(e) => setFilterCategory(e.target.value || null)}
              className="text-xs border border-border bg-input rounded-md px-2 py-1 text-foreground"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <div className="flex border border-border rounded-md overflow-hidden">
            {(['week', 'month', 'list'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-2.5 py-1 text-xs capitalize transition-colors ${
                  view === v
                    ? 'bg-brand text-brand-foreground'
                    : 'bg-input text-muted-foreground hover:text-foreground'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar body */}
      {view === 'week' && (
        <WeekView
          events={filteredEvents}
          weekDays={weekDays}
          today={today}
          onSelectEvent={setSelectedEvent}
        />
      )}
      {view === 'month' && (
        <MonthView
          events={filteredEvents}
          weekStart={weekStart}
          today={today}
          onSelectEvent={setSelectedEvent}
        />
      )}
      {view === 'list' && <ListView events={filteredEvents} onSelectEvent={setSelectedEvent} />}

      {/* Event detail popover */}
      {selectedEvent && (
        <EventDetail event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  )
}

function WeekView({
  events,
  weekDays,
  today,
  onSelectEvent,
}: {
  events: EventWithCategory[]
  weekDays: Date[]
  today: Date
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

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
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
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {DAY_NAMES[day.getDay()]}
              </div>
              <div
                className={`text-sm font-medium mt-0.5 ${
                  isToday
                    ? 'w-7 h-7 rounded-full bg-brand text-brand-foreground flex items-center justify-center mx-auto'
                    : 'text-foreground'
                }`}
              >
                {day.getDate()}
              </div>
            </div>
          )
        })}
      </div>

      {/* Time grid */}
      <div className="relative overflow-y-auto" style={{ maxHeight: `${12 * HOUR_HEIGHT}px` }}>
        <div
          className="grid grid-cols-[56px_repeat(7,1fr)]"
          style={{ height: `${hours.length * HOUR_HEIGHT}px` }}
        >
          {/* Time labels */}
          <div className="relative border-r border-border">
            {hours.map((h) => (
              <div
                key={h}
                className="absolute right-2 text-[10px] text-muted-foreground -translate-y-1/2 tabular-nums"
                style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT}px` }}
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
                    style={{ top: `${(h - START_HOUR) * HOUR_HEIGHT}px` }}
                  />
                ))}

                {/* Event blocks */}
                {dayEvents.map((event) => (
                  <EventBlock key={event.id} event={event} onClick={() => onSelectEvent(event)} />
                ))}
              </div>
            )
          })}
        </div>

        {/* Current time indicator */}
        {weekDays.some((d) => isSameDay(d, today)) && (
          <NowIndicator weekDays={weekDays} today={today} />
        )}
      </div>
    </div>
  )
}

function EventBlock({ event, onClick }: { event: EventWithCategory; onClick: () => void }) {
  const start = new Date(event.starts_at)
  const end = event.ends_at ? new Date(event.ends_at) : new Date(start.getTime() + 60 * 60 * 1000)

  const startMinutes = start.getHours() * 60 + start.getMinutes()
  const endMinutes = end.getHours() * 60 + end.getMinutes()
  const durationMinutes = Math.max(endMinutes - startMinutes, 30)

  const topPx = ((startMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
  const heightPx = (durationMinutes / 60) * HOUR_HEIGHT

  const color = getEventColor(event)
  const isShort = durationMinutes <= 60

  return (
    <button
      onClick={onClick}
      className="absolute left-0.5 right-0.5 rounded-md px-1.5 py-0.5 text-left overflow-hidden cursor-pointer transition-opacity hover:opacity-80 z-10"
      style={{
        top: `${topPx}px`,
        height: `${heightPx}px`,
        backgroundColor: `${color}20`,
        borderLeft: `3px solid ${color}`,
      }}
      title={`${event.title}\n${formatTime(start)}–${formatTime(end)}`}
    >
      <div className="text-[11px] font-medium truncate" style={{ color }}>
        {event.title}
      </div>
      {!isShort && (
        <div className="text-[10px] text-muted-foreground truncate">
          {formatTime(start)} – {formatTime(end)}
        </div>
      )}
    </button>
  )
}

function NowIndicator({ weekDays, today }: { weekDays: Date[]; today: Date }) {
  const now = new Date()
  const dayIdx = weekDays.findIndex((d) => isSameDay(d, today))
  if (dayIdx < 0) return null

  const minutes = now.getHours() * 60 + now.getMinutes()
  const topPx = ((minutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
  if (topPx < 0 || topPx > (END_HOUR - START_HOUR) * HOUR_HEIGHT) return null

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
  weekStart,
  today,
  onSelectEvent,
}: {
  events: EventWithCategory[]
  weekStart: Date
  today: Date
  onSelectEvent: (e: EventWithCategory) => void
}) {
  const month = weekStart.getMonth()
  const year = weekStart.getFullYear()
  const firstOfMonth = new Date(year, month, 1)
  const startDay = firstOfMonth.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const calendarDays: (Date | null)[] = []
  for (let i = 0; i < startDay; i++) calendarDays.push(null)
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(new Date(year, month, d))
  while (calendarDays.length % 7 !== 0) calendarDays.push(null)

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-card">
      <div className="grid grid-cols-7">
        {DAY_NAMES.map((name) => (
          <div
            key={name}
            className="text-center py-2 text-[10px] uppercase tracking-wider text-muted-foreground border-b border-border"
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
              className={`min-h-[80px] border-b border-r border-border p-1 ${
                !day ? 'bg-muted/30' : isToday ? 'bg-brand/5' : ''
              }`}
            >
              {day && (
                <>
                  <div
                    className={`text-xs mb-1 ${
                      isToday
                        ? 'w-5 h-5 rounded-full bg-brand text-brand-foreground flex items-center justify-center font-medium'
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
                        className="block w-full text-left text-[10px] truncate rounded px-1 py-0.5 mb-0.5 hover:opacity-80 transition-opacity"
                        style={{ backgroundColor: `${color}20`, color }}
                      >
                        {event.title}
                      </button>
                    )
                  })}
                  {dayEvents.length > 3 && (
                    <div className="text-[10px] text-muted-foreground px-1">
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
  onSelectEvent,
}: {
  events: EventWithCategory[]
  onSelectEvent: (e: EventWithCategory) => void
}) {
  const sorted = [...events].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
  )

  const upcoming = sorted.filter((e) => new Date(e.starts_at) >= new Date())
  const past = sorted.filter((e) => new Date(e.starts_at) < new Date())

  if (sorted.length === 0) {
    return (
      <div className="text-center py-12 text-sm text-muted-foreground">
        No events found. Create one to get started.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {upcoming.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Upcoming
          </h3>
          <div className="space-y-1">
            {upcoming.map((event) => (
              <ListItem key={event.id} event={event} onClick={() => onSelectEvent(event)} />
            ))}
          </div>
        </div>
      )}
      {past.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Past
          </h3>
          <div className="space-y-1">
            {past.map((event) => (
              <ListItem key={event.id} event={event} onClick={() => onSelectEvent(event)} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function ListItem({ event, onClick }: { event: EventWithCategory; onClick: () => void }) {
  const start = new Date(event.starts_at)
  const end = event.ends_at ? new Date(event.ends_at) : null
  const color = getEventColor(event)

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg border border-border bg-card hover:bg-accent/50 transition-colors text-left"
    >
      <div className="w-1 self-stretch rounded-full shrink-0" style={{ backgroundColor: color }} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground truncate">{event.title}</div>
        <div className="text-xs text-muted-foreground">
          {start.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}{' '}
          {formatTime(start)}
          {end && ` – ${formatTime(end)}`}
        </div>
      </div>
      {event.location && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
          <MapPin size={11} />
          <span className="max-w-[120px] truncate">{event.location}</span>
        </div>
      )}
      {event.event_categories && (
        <span
          className="text-[10px] px-1.5 py-0.5 rounded-full shrink-0 font-medium"
          style={{ backgroundColor: `${color}20`, color }}
        >
          {event.event_categories.name}
        </span>
      )}
    </button>
  )
}

function EventDetail({ event, onClose }: { event: EventWithCategory; onClose: () => void }) {
  const start = new Date(event.starts_at)
  const end = event.ends_at ? new Date(event.ends_at) : null
  const color = getEventColor(event)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border rounded-xl shadow-xl max-w-md w-full mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1" style={{ backgroundColor: color }} />
        <div className="p-5 space-y-3">
          <div>
            <h3 className="text-lg font-semibold text-foreground">{event.title}</h3>
            {event.event_categories && (
              <span
                className="inline-block text-[11px] px-2 py-0.5 rounded-full mt-1 font-medium"
                style={{ backgroundColor: `${color}20`, color }}
              >
                {event.event_categories.name}
              </span>
            )}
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

          <div className="flex justify-end pt-2">
            <Button size="xs" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
