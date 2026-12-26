import { AlertTriangle, Lock } from 'lucide-react'
import Link from 'next/link'

/** The line across the top of a group's pages while a payment is overdue. */
export function LapseBanner({
  text,
  serious,
  billingHref,
}: {
  text: string
  /** read-only or locked, as against a warning */
  serious: boolean
  /** set for admins: where billing is fixed */
  billingHref: string | null
}) {
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2.5 text-[13px] md:px-8 ${
        serious
          ? 'border-destructive/30 bg-destructive/10 text-destructive'
          : 'border-warning/30 bg-warning/10 text-foreground'
      }`}
    >
      <AlertTriangle size={15} aria-hidden="true" className="shrink-0" />
      <p className="min-w-0 flex-1">{text}</p>
      {billingHref && (
        <Link href={billingHref} className="font-semibold underline underline-offset-2">
          Open Subscription
        </Link>
      )}
    </div>
  )
}

/** What stands in for a page while the group is locked. */
export function LapseLocked({
  groupName,
  isAdmin,
  billingHref,
  issuesHref,
}: {
  groupName: string
  isAdmin: boolean
  billingHref: string
  issuesHref: string
}) {
  return (
    <div className="mx-auto max-w-xl p-4 py-16 text-center md:p-8 md:py-24">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Lock size={22} aria-hidden="true" />
      </div>
      <h1 className="text-[22px] font-semibold tracking-tight text-foreground">
        {groupName} is locked
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        A subscription payment is overdue.{' '}
        {isAdmin
          ? 'Everything comes back as soon as billing is updated. Nothing has been deleted.'
          : 'An admin of this group needs to update billing. Everything comes back as soon as they do; nothing has been deleted.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {isAdmin && (
          <Link
            href={billingHref}
            className="inline-flex items-center rounded-full bg-brand px-4 py-2 text-[13px] font-semibold text-brand-foreground hover:bg-brand-hover"
          >
            Update billing
          </Link>
        )}
        <Link
          href={issuesHref}
          className="inline-flex items-center rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold text-foreground hover:bg-accent"
        >
          Report an emergency
        </Link>
      </div>
    </div>
  )
}
