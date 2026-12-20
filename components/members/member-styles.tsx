import type { ReactNode } from 'react'

/** Shared pieces for the member screens (no client code here). */

export const ERROR_BANNER =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'

export const TAG = 'rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground'

export const membersText = (n: number) => `${n} member${n !== 1 ? 's' : ''}`

export const ACCESS_LABELS: Record<string, string> = {
  full: 'Can manage everything',
  limited: 'Regular member access',
  read_only: 'Can look, not change',
  none: 'No access',
}

/** What someone is in the group, with the role's own colour as a dot. */
export function RolePill({ name, color }: { name: string; color: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color ?? 'var(--brand)' }}
      />
      {name}
    </span>
  )
}

/** Current standing, in the status's own colour when it has one. */
export function StatusPill({ name, color }: { name: string; color: string | null }) {
  return (
    <span
      className="inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold text-muted-foreground"
      style={color ? { borderColor: color, color } : undefined}
    >
      {name}
    </span>
  )
}

export function Panel({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function NoRosterAccess() {
  return (
    <div className="p-4 md:p-8 max-w-[1240px] mx-auto">
      <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
        <p className="font-semibold text-foreground">You cannot see the member list</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your role in this group does not include the roster. Ask an officer if you need it.
        </p>
      </div>
    </div>
  )
}
