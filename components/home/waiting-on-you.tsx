import Link from 'next/link'
import { PILL, PILL_BRAND, PILL_DESTRUCTIVE } from '@/components/home/pill-styles'
import type { WaitingRow } from '@/lib/utils/todo'

// Presentational only, like home-sections.tsx.

/**
 * What is waiting on the person as an officer, admin or committee member.
 * Hidden when empty. With `limit`, the rest sit behind "See all".
 */
export function WaitingOnYou({
  rows,
  base,
  limit,
}: {
  rows: WaitingRow[]
  base: string
  /** show only the first few (Home); the full page passes none */
  limit?: number
}) {
  if (rows.length === 0) return null
  const shown = limit ? rows.slice(0, limit) : rows
  const hidden = rows.length - shown.length
  return (
    <section>
      <h2 className="text-base font-semibold tracking-tight mb-2.5">
        Waiting on you{' '}
        <span className="text-[13px] font-medium text-muted-foreground">
          {rows.length} {rows.length === 1 ? 'item' : 'items'}
        </span>
      </h2>
      <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
        {shown.map((r) => (
          <li key={r.key} className="flex items-center gap-3.5 px-4 py-3.5 md:px-5">
            <span
              className={`w-[68px] shrink-0 rounded-full px-2 py-1 text-center text-[11.5px] font-semibold ${
                r.overdue ? 'bg-destructive/10 text-destructive' : 'bg-brand/10 text-brand'
              }`}
            >
              {r.tag}
            </span>
            <Link href={`${base}${r.path}`} className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-foreground truncate">
                {r.title}
              </span>
              <span className="block text-[13px] text-muted-foreground truncate">{r.detail}</span>
            </Link>
            <Link
              href={`${base}${r.path}`}
              className={`${PILL} ${r.overdue ? PILL_DESTRUCTIVE : PILL_BRAND} shrink-0 max-sm:hidden`}
            >
              {r.action}
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <Link
          href={`${base}/todo`}
          className="mt-2.5 inline-block text-[13px] font-medium text-brand hover:underline"
        >
          See all {rows.length}
        </Link>
      )}
    </section>
  )
}
