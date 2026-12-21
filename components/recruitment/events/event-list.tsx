import { ChevronDown } from 'lucide-react'
import { EventTimeText } from '@/components/ui/zoned-time'
import type { EventRow } from '@/dal/events'

/** Events as expandable rows; the expanded body is supplied by the panel. */
export function EventList({
  events,
  expandedEvent,
  onToggle,
  renderDetail,
}: {
  events: EventRow[]
  expandedEvent: string | null
  onToggle: (id: string) => void
  renderDetail: (event: EventRow) => React.ReactNode
}) {
  return (
    <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
      {events.map((event) => {
        const isExpanded = expandedEvent === event.id
        const eventDate = new Date(event.starts_at)
        const isPast = eventDate < new Date()

        return (
          <li key={event.id}>
            <button
              type="button"
              onClick={() => onToggle(event.id)}
              aria-expanded={isExpanded}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-accent/50 md:px-5"
            >
              <span
                className={`flex h-[52px] w-[52px] shrink-0 flex-col items-center justify-center rounded-xl bg-muted ${isPast ? 'opacity-60' : ''}`}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {eventDate.toLocaleDateString([], { month: 'short' })}
                </span>
                <span className="text-lg font-semibold leading-none text-foreground">
                  {eventDate.getDate()}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-foreground">
                  {event.title}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  <EventTimeText iso={event.starts_at} weekday />
                  {event.location && ` · ${event.location}`}
                </span>
              </span>
              {isPast && (
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  Past
                </span>
              )}
              <ChevronDown
                size={16}
                className={`shrink-0 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              />
            </button>

            {isExpanded && (
              <div className="border-t border-border bg-muted/40 px-4 py-4 md:px-5">
                {renderDetail(event)}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
