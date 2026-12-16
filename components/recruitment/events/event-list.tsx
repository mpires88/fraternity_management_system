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
    <div className="space-y-3">
      {events.map((event) => {
        const isExpanded = expandedEvent === event.id
        const eventDate = new Date(event.starts_at)
        const isPast = eventDate < new Date()

        return (
          <div key={event.id} className="rounded-lg border border-border overflow-hidden">
            <button
              type="button"
              onClick={() => onToggle(event.id)}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/30 transition-colors"
            >
              <div>
                <div className="font-medium text-sm">{event.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {eventDate.toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                  {event.location && ` · ${event.location}`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isPast && (
                  <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                    Past
                  </span>
                )}
                <svg
                  className={`w-4 h-4 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </button>

            {isExpanded && (
              <div className="border-t border-border px-4 py-3">{renderDetail(event)}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}
