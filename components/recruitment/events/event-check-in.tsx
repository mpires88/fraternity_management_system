'use client'

import type { EventRow } from '@/dal/events'
import type { ProspectWithCounts } from '@/dal/recruitment'

/**
 * Expanded-event body — description + prospect check-in. Shared by the list and
 * the calendar so check-in works identically in either view. The search text is
 * owned by the panel so it survives switching between events and views.
 */
export function EventCheckIn({
  event,
  prospects,
  search,
  onSearch,
  onCheckIn,
  isPending,
}: {
  event: EventRow
  prospects: ProspectWithCounts[]
  search: string
  onSearch: (value: string) => void
  onCheckIn: (eventId: string, prospectId: string) => void
  isPending: boolean
}) {
  const active = prospects.filter((p) => p.status === 'prospect')
  const filteredProspects = search
    ? active.filter((p) => p.full_name.toLowerCase().includes(search.toLowerCase()))
    : active

  return (
    <div className="space-y-3">
      {event.description && <p className="text-sm text-muted-foreground">{event.description}</p>}
      <div>
        <div className="text-xs font-medium text-muted-foreground mb-2">Check In Prospects</div>
        <input
          type="text"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search prospects..."
          className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring mb-2"
        />
        {filteredProspects.length === 0 ? (
          <p className="text-xs text-muted-foreground">No active prospects.</p>
        ) : (
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {filteredProspects.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/30"
              >
                <span className="text-sm">{p.full_name}</span>
                <button
                  type="button"
                  onClick={() => onCheckIn(event.id, p.id)}
                  disabled={isPending}
                  className="text-xs px-2 py-0.5 rounded bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  Check In
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
