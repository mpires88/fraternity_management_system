'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { approveExtraPeople, getExtraPeopleQuote } from '@/actions/subscriptions.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_PRIMARY,
  S_QUIET,
} from '@/components/admin/settings-card'
import { formatDay } from '@/lib/utils/dates'
import {
  blocksNeeded,
  type ExtraPeopleQuote,
  formatCents,
  type GroupSubscription,
  type PeopleApproval,
  peopleCovered,
  quoteLine,
} from '@/lib/utils/subscription'

const DATE = { month: 'long', day: 'numeric', year: 'numeric' } as const

/**
 * How many people the group's plan covers, and the one place an admin
 * agrees to pay for more. Who counts is set by the plan: only people who
 * hold an office or an admin role, or every current member as well.
 */
export function SubscriptionPeopleCard({
  subscription: sub,
  approvals,
}: {
  subscription: GroupSubscription
  approvals: PeopleApproval[]
}) {
  const router = useRouter()
  const [quote, setQuote] = useState<ExtraPeopleQuote | null>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  const covered = peopleCovered(sub)
  if (covered == null) return null
  const people = sub.people_count ?? 0
  const everyone = sub.people_counted === 'everyone'
  const oneMore = everyone
    ? 'Nobody else can be added as a current member, or given an office or an admin role,'
    : 'Nobody else can be given an office or an admin role'
  const blocks = sub.approved_extra_blocks ?? 0
  const size = sub.extra_block_size ?? 0
  const over = people > covered
  // a block can be given back once the people there now fit without it
  const canGiveBack = blocks > 0 && blocksNeeded(people, sub) < blocks

  function ask(blocksTo: number) {
    setError('')
    startTransition(async () => {
      const result = await getExtraPeopleQuote({ blocks_to: blocksTo })
      if (!result.success || !result.data) {
        setError(result.error ?? 'The price could not be worked out. Please try again.')
        return
      }
      setQuote(result.data)
    })
  }

  function approve() {
    if (!quote) return
    setError('')
    startTransition(async () => {
      const result = await approveExtraPeople({ blocks_to: quote.blocks_to })
      if (!result.success) {
        setError(result.error ?? 'That was not saved. Please try again.')
        return
      }
      setQuote(null)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>People</CardTitle>
        <CardDescription>
          {everyone
            ? 'The plan covers a number of current members and officers. Alumni on the list are not counted.'
            : 'The plan covers a number of people who hold an office or an admin role. Everyone else on the group’s list is free.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
          <div>
            <dt className="text-[13px] text-muted-foreground">
              {everyone ? 'Current members and officers' : 'Hold an office or admin role'}
            </dt>
            <dd className="text-sm font-semibold text-foreground">{people}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted-foreground">The plan covers</dt>
            <dd className="text-sm text-foreground">
              {covered}
              {blocks > 0 && (
                <span className="text-muted-foreground">
                  {' '}
                  · {sub.included_people} included, {blocks * size} added
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted-foreground">Each further {size}</dt>
            <dd className="text-sm text-foreground">
              {formatCents(sub.extra_block_cents ?? 0)} a month
            </dd>
          </div>
        </dl>

        {over && (
          <p className="rounded-xl bg-warning/10 px-3.5 py-2.5 text-[13px] text-foreground">
            {people - covered === 1
              ? '1 person more than the plan covers.'
              : `${people - covered} people more than the plan covers.`}{' '}
            {sub.people_limit_enforced
              ? `${oneMore} until more are approved.`
              : 'Nothing is held back for now.'}
          </p>
        )}
        {!over && sub.people_limit_enforced && people === covered && (
          <p className="text-[13px] text-muted-foreground">
            The plan is full. {oneMore} until more are approved here.
          </p>
        )}

        {quote ? (
          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-sm text-foreground">
              {quoteLine(quote, quote.renews_on ? formatDay(quote.renews_on, DATE) : null)}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={S_PRIMARY} onClick={approve} disabled={isPending}>
                {isPending
                  ? 'Saving…'
                  : quote.blocks_to > quote.blocks_now
                    ? 'Approve the extra cost'
                    : 'Give them back'}
              </button>
              <button
                type="button"
                className={S_QUIET}
                onClick={() => setQuote(null)}
                disabled={isPending}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={S_PRIMARY}
              onClick={() => ask(Math.max(blocks + 1, blocksNeeded(people, sub)))}
              disabled={isPending}
            >
              {isPending ? 'Working out the price…' : `Add room for ${size} more`}
            </button>
            {canGiveBack && (
              <button
                type="button"
                className={S_QUIET}
                onClick={() => ask(blocks - 1)}
                disabled={isPending}
              >
                Give {size} back
              </button>
            )}
          </div>
        )}
        {error && (
          <div role="alert" className={S_ERROR}>
            {error}
          </div>
        )}

        {approvals.length > 0 && (
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-foreground">Approvals</p>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {approvals.map((a) => (
                <li key={a.id} className="px-3.5 py-2.5 text-[13px]">
                  <span className="text-foreground">
                    {a.blocks_to > a.blocks_from
                      ? `Room for ${(a.blocks_to - a.blocks_from) * a.block_size} more`
                      : `${(a.blocks_from - a.blocks_to) * a.block_size} given back`}
                  </span>
                  <span className="text-muted-foreground">
                    {' '}
                    · {a.approved_by_name ?? 'Someone no longer here'} ·{' '}
                    {formatDay(a.approved_at.slice(0, 10), DATE)}
                    {a.blocks_to > a.blocks_from &&
                      ` · ${formatCents(a.block_cents)} a month for each ${a.block_size}`}
                    {a.part_charge_cents != null &&
                      ` · ${formatCents(a.part_charge_cents)} for the rest of that period`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
