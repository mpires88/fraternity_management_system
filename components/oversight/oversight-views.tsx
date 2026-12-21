import { Check, Eye } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { MemberAvatar } from '@/components/shared/member-avatar'
import type { ContractPacketRollup } from '@/dal/housing-contracts'
import type { OversightMember } from '@/dal/oversight'

/** The read-only pieces of the oversight page (no client code here). */

const TAG = 'rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground'
const STATUS = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold'
const SIGNED = 'bg-success/15 text-success'
const WAITING = 'bg-muted text-muted-foreground'

export function OversightEmpty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
      <p className="font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>
    </div>
  )
}

export function OversightHeader({
  viewerGroupName,
  selectedName,
  relationshipName,
  viewOnly = true,
}: {
  viewerGroupName: string
  selectedName?: string
  relationshipName?: string
  /** False on the one section where admins can change something. */
  viewOnly?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          Oversight
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {selectedName
            ? `What ${viewerGroupName} can see of ${selectedName}.`
            : `What ${viewerGroupName} can see of the groups it oversees.`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {relationshipName && <span className={TAG}>{relationshipName}</span>}
        {viewOnly && (
          <span className={`${TAG} inline-flex items-center gap-1`}>
            <Eye size={12} aria-hidden="true" />
            View only
          </span>
        )}
      </div>
    </div>
  )
}

/** Pill links that switch between groups or sections. */
export function OversightTabs({
  label,
  items,
  segmented = false,
}: {
  label: string
  items: { key: string; label: string; href: string; active: boolean }[]
  segmented?: boolean
}) {
  if (segmented) {
    return (
      <nav
        aria-label={label}
        className="inline-flex max-w-full flex-wrap gap-1 rounded-full border border-border bg-muted/50 p-1"
      >
        {items.map((i) => (
          <Link
            key={i.key}
            href={i.href}
            aria-current={i.active ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
              i.active
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {i.label}
          </Link>
        ))}
      </nav>
    )
  }
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.active ? 'page' : undefined}
          className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${
            i.active
              ? 'border-brand bg-brand/10 text-brand'
              : 'border-border bg-card text-foreground hover:bg-accent'
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  )
}

export function OversightRoster({ members }: { members: OversightMember[] }) {
  if (members.length === 0) {
    return (
      <OversightEmpty title="No members to show">
        This group has nobody on its roster.
      </OversightEmpty>
    )
  }
  return (
    <section className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {members.length} member{members.length !== 1 ? 's' : ''}
      </p>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
              <th className="px-5 py-2.5 font-semibold">Name</th>
              <th className="px-5 py-2.5 font-semibold">Role</th>
              <th className="px-5 py-2.5 font-semibold">Status</th>
              <th className="px-5 py-2.5 font-semibold">Email</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {members.map((m) => (
              <tr key={m.membershipId}>
                <td className="px-5 py-3">
                  <span className="flex items-center gap-3">
                    <MemberAvatar fullName={m.name} size="md" />
                    <span className="font-semibold text-foreground">{m.name}</span>
                  </span>
                </td>
                <td className="px-5 py-3 text-foreground">{m.role}</td>
                <td className="px-5 py-3">
                  <span className={TAG}>{m.status}</span>
                </td>
                <td className="px-5 py-3 text-[13px]">
                  {m.email ? (
                    <a
                      href={`mailto:${m.email}`}
                      className="text-muted-foreground hover:text-foreground hover:underline"
                    >
                      {m.email}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">None on file</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function SignedPill({
  signed,
  declined,
  who,
}: {
  signed: boolean
  declined?: boolean
  who: string
}) {
  if (declined) {
    return <span className={`${STATUS} bg-destructive/10 text-destructive`}>{who} declined</span>
  }
  return (
    <span className={`${STATUS} ${signed ? SIGNED : WAITING}`}>
      {signed && <Check size={12} aria-hidden="true" />}
      {signed ? `${who} signed` : `${who} not signed yet`}
    </span>
  )
}

export function OversightContracts({ packets }: { packets: ContractPacketRollup[] }) {
  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="p-5">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">Housing contracts</h2>
        <p className="text-sm text-muted-foreground">Who has signed for this term.</p>
      </div>
      {packets.length === 0 ? (
        <p className="border-t border-border p-5 text-sm text-muted-foreground">
          No contracts have been sent for this term.
        </p>
      ) : (
        packets.map((p) => {
          const pct = p.total > 0 ? Math.round((p.fully_signed_count / p.total) * 100) : 0
          return (
            <div key={`${p.facility_name}-${p.created_at}`} className="border-t border-border p-5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-foreground">
                  {p.facility_name} · {p.term_name}
                </span>
                <span className="text-sm text-muted-foreground">
                  {p.fully_signed_count} of {p.total} signed by everyone
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
              </div>
              <ul className="mt-2 divide-y divide-border">
                {p.residents.map((r) => (
                  <li
                    key={r.package_id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {r.person_name}
                      </span>
                      <span className="block text-xs text-muted-foreground">{r.room_name}</span>
                    </span>
                    <SignedPill
                      who="Resident"
                      signed={r.resident_signed}
                      declined={!r.resident_signed && r.resident_status === 'declined'}
                    />
                    <SignedPill who="Manager" signed={r.manager_signed} />
                  </li>
                ))}
              </ul>
            </div>
          )
        })
      )}
    </section>
  )
}
