import type { EventRow } from '@/dal/events'
import {
  eventBounds,
  eventTime,
  formatHour,
  HOUR_PX,
  layoutColumn,
} from '@/lib/utils/calendar-layout'

export type TimeColumn = { key: string; events: EventRow[]; header?: React.ReactNode }

/** Vertical time grid for the day and week views; overlapping events share lanes. */
export function TimeGrid({
  startHour,
  endHour,
  columns,
  expandedEvent,
  onSelect,
  minWidthClass,
}: {
  startHour: number
  endHour: number
  columns: TimeColumn[]
  expandedEvent: string | null
  onSelect: (id: string) => void
  minWidthClass?: string
}) {
  const hours = endHour - startHour
  const totalPx = hours * HOUR_PX
  const hourList = Array.from({ length: hours + 1 }, (_, i) => startHour + i)
  const hasHeaders = columns.some((c) => c.header)

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <div className={minWidthClass ?? ''}>
        {hasHeaders && (
          <div className="flex border-b border-border bg-muted/50">
            <div className="w-14 shrink-0 border-r border-border" />
            {columns.map((col) => (
              <div key={col.key} className="flex-1 border-r border-border last:border-r-0">
                {col.header}
              </div>
            ))}
          </div>
        )}
        <div className="flex">
          {/* Hour labels */}
          <div
            className="relative w-14 shrink-0 border-r border-border"
            style={{ height: totalPx }}
          >
            {hourList.slice(0, -1).map((h) => (
              <div
                key={h}
                className="absolute right-1.5 text-[10px] tabular-nums text-muted-foreground"
                style={{ top: (h - startHour) * HOUR_PX }}
              >
                {formatHour(h)}
              </div>
            ))}
          </div>
          {/* Day columns */}
          <div className="flex flex-1">
            {columns.map((col) => {
              const laid = layoutColumn(col.events, startHour)
              return (
                <div
                  key={col.key}
                  className="relative flex-1 border-r border-border last:border-r-0"
                  style={{ height: totalPx }}
                >
                  {hourList.map((h) => (
                    <div
                      key={h}
                      className="pointer-events-none absolute inset-x-0 border-t border-border/50"
                      style={{ top: (h - startHour) * HOUR_PX }}
                    />
                  ))}
                  {laid.map(({ event, topPx, heightPx, lane, cols }) => {
                    const { start, end } = eventBounds(event)
                    const isSelected = expandedEvent === event.id
                    return (
                      <button
                        key={event.id}
                        type="button"
                        onClick={() => onSelect(event.id)}
                        title={`${event.title} · ${eventTime(start.toISOString())}–${eventTime(end.toISOString())}`}
                        style={{
                          top: topPx,
                          height: heightPx,
                          left: `calc(${(lane / cols) * 100}% + 1px)`,
                          width: `calc(${100 / cols}% - 2px)`,
                        }}
                        className={`absolute overflow-hidden rounded px-1 py-0.5 text-left text-[10px] leading-tight ring-1 transition-colors ${
                          isSelected
                            ? 'bg-primary text-primary-foreground ring-primary'
                            : 'bg-primary/10 text-primary ring-primary/20 hover:bg-primary/20'
                        }`}
                      >
                        <span className="block truncate font-medium">{event.title}</span>
                        {heightPx >= 32 && (
                          <span className="block truncate opacity-80">
                            {eventTime(start.toISOString())}–{eventTime(end.toISOString())}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
