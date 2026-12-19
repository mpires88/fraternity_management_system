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
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="grid grid-cols-7 border-b border-border bg-muted/50">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="px-1 py-1.5 text-center text-xs font-medium text-muted-foreground"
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
              className={`min-h-[74px] border-b border-r border-border p-1 last-of-type:border-r-0 ${
                day ? '' : 'bg-muted/20'
              }`}
            >
              {day && date && (
                <>
                  <button
                    type="button"
                    onClick={() => onPickDay(date)}
                    aria-label={`View ${date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}
                    className={`mb-1 flex h-5 w-5 items-center justify-center rounded-full text-xs transition-colors ${
                      isToday
                        ? 'bg-primary text-primary-foreground font-semibold'
                        : 'text-muted-foreground hover:bg-muted'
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
