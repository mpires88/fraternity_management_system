import Link from 'next/link'

export type SegmentedLink = {
  href: string
  label: string
  active: boolean
  /** small count bubble after the label; hidden when 0 or undefined */
  count?: number
}

/** Pill-shaped switch between views of one page. Each segment is a link. */
export function SegmentedLinks({ label, items }: { label: string; items: SegmentedLink[] }) {
  return (
    <nav aria-label={label} className="inline-flex gap-1 rounded-full bg-muted p-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
            item.active
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {item.label}
          {item.count !== undefined && item.count > 0 && (
            <span className="rounded-full bg-brand text-brand-foreground text-[11px] px-1.5 py-px tabular-nums">
              {item.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  )
}
