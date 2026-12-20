import type { EventRow } from '@/dal/events'
import { monthCells, sameDay, WEEKDAYS } from '@/lib/utils/calendar-layout'

export function MonthGrid({
  calRef,
  today,
  eventsOnDay,
  onPickDay,
  eventPill,
}: {
  calRef: Date
  today: Date
  eventsOnDay: (date: Date) => EventRow[]
  onPickDay: (date: Date) => void
  eventPill: (event: EventRow) => React.ReactNode
}) {
  const year = calRef.getFullYear()
  const month = calRef.getMonth()

  const cells = monthCells(year, month)

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="grid grid-cols-7 border-b border-border">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
          >
            {wd}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day, i) => {
          const date = day ? new Date(year, month, day) : null
          const dayEvents = date ? eventsOnDay(date) : []
          const isToday = date ? sameDay(date, today) : false
          return (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed calendar grid slots
              key={i}
              className={`min-h-[88px] border-b border-r border-border p-1.5 last-of-type:border-r-0 ${
                day ? '' : 'bg-muted/30'
              }`}
            >
              {day && date && (
                <>
                  <button
                    type="button"
                    onClick={() => onPickDay(date)}
                    aria-label={`View ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}
                    className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full text-[13px] transition-colors ${
                      isToday
                        ? 'bg-brand text-brand-foreground font-semibold'
                        : 'text-foreground hover:bg-accent'
                    }`}
                  >
                    {day}
                  </button>
                  <div className="space-y-0.5">{dayEvents.map((event) => eventPill(event))}</div>
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
