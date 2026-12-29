import { type TurnView, VIEW_LABEL, viewTone } from '@/lib/utils/chores'
import { formatInZone } from '@/lib/utils/dates'

const TONE = {
  neutral: 'bg-muted text-muted-foreground',
  good: 'bg-success/15 text-success',
  warn: 'bg-warning/15 text-foreground',
  bad: 'bg-destructive/10 text-destructive',
} as const

export function TurnPill({ view }: { view: TurnView }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${TONE[viewTone(view)]}`}
    >
      {VIEW_LABEL[view]}
    </span>
  )
}

const WHEN = {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
} as const
const TIME = { hour: 'numeric', minute: '2-digit' } as const

/** "Thu, Feb 11, 9:00 PM" in the chapter's time. */
export function when(iso: string, timeZone: string): string {
  return formatInZone(iso, timeZone, WHEN)
}

/** When a turn is due: a deadline, or a window on one day. */
export function dueText(
  turn: { opens_at: string | null; due_at: string },
  timeZone: string
): string {
  if (!turn.opens_at) return `Due ${when(turn.due_at, timeZone)}`
  return `${when(turn.opens_at, timeZone)} to ${formatInZone(turn.due_at, timeZone, TIME)}`
}

export const C_CARD = 'rounded-2xl border border-border bg-card'
export const C_H2 = 'text-[17px] font-semibold tracking-tight text-foreground'
export const C_SUB = 'text-[13px] text-muted-foreground'
export const C_LABEL = 'block text-[13px] font-semibold text-foreground mb-1.5'
export const C_INPUT =
  'w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40'
export const C_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors'
export const C_QUIET =
  'inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors'
export const C_ERROR =
  'rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive'
