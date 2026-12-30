import { STATUS_LABEL, type SubscriptionStatus, statusTone } from '@/lib/utils/subscription'

const TONE = {
  good: 'bg-success/15 text-success',
  warn: 'bg-warning/15 text-warning',
  bad: 'bg-destructive/10 text-destructive',
  quiet: 'bg-muted text-muted-foreground',
} as const

export function SubscriptionStatusPill({ status }: { status: SubscriptionStatus }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE[statusTone(status)]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}
