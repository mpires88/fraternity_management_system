'use client'

import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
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
  error,
}: {
  event: EventRow
  prospects: ProspectWithCounts[]
  search: string
  onSearch: (value: string) => void
  onCheckIn: (eventId: string, prospectId: string) => void
  isPending: boolean
  error?: string | null
}) {
  const active = prospects.filter((p) => p.status === 'prospect')
  const filteredProspects = search
    ? active.filter((p) => p.full_name.toLowerCase().includes(search.toLowerCase()))
    : active

  return (
    <div className="space-y-3">
      {event.description && <p className="text-sm text-muted-foreground">{event.description}</p>}
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Check in prospects
        </p>
        <input
          type="search"
          aria-label="Search prospects"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search by name"
          className="mb-2 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
        />
        {error && (
          <p role="alert" className="mb-2 text-sm text-destructive">
            {error}
          </p>
        )}
        {filteredProspects.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {search ? 'Nobody matches that name.' : 'There are no prospects to check in.'}
          </p>
        ) : (
          <ul className="max-h-56 overflow-y-auto rounded-xl border border-border bg-card divide-y divide-border">
            {filteredProspects.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-3.5 py-2">
                <span className="truncate text-sm font-medium text-foreground">{p.full_name}</span>
                <button
                  type="button"
                  onClick={() => onCheckIn(event.id, p.id)}
                  disabled={isPending}
                  className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
                >
                  Check in
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
