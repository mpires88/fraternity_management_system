'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { setBillingContact } from '@/actions/subscriptions.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_INPUT,
  S_LABEL,
  S_PRIMARY,
} from '@/components/admin/settings-card'
import { SubscriptionPeopleCard } from '@/components/admin/tabs/subscription-people-card'
import { SubscriptionStatusPill } from '@/components/subscriptions/status-pill'
import { FEATURE_CATALOG } from '@/lib/constants/features'
import { formatDay } from '@/lib/utils/dates'
import {
  formatCents,
  type GroupSubscription,
  minimumApplies,
  type PeopleApproval,
  periodCents,
  priceLine,
  type SubscriptionPayment,
  standingLine,
  yearlyLine,
} from '@/lib/utils/subscription'

const DATE = { month: 'long', day: 'numeric', year: 'numeric' } as const
const day = (d: string | null) => (d ? formatDay(d, DATE) : null)

/**
 * The group's own subscription: what it is on, who gets the bill, and
 * what has been paid. Only the billing contact can be changed here; the
 * plan is set by Chapter Portal's own administrators.
 */
export function SubscriptionTab({
  subscription,
  payments,
  approvals,
  groupName,
}: {
  subscription: GroupSubscription | null
  payments: SubscriptionPayment[]
  /** every time an admin agreed to cover more people */
  approvals: PeopleApproval[]
  groupName: string
}) {
  const router = useRouter()
  const [name, setName] = useState(subscription?.billing_name ?? '')
  const [email, setEmail] = useState(subscription?.billing_email ?? '')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()

  if (!subscription) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Subscription</CardTitle>
          <CardDescription>
            Subscription details are not available yet. Nothing is being charged.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const sub = subscription
  const bill = periodCents(sub, sub.member_count, sub.billing_period)
  const included = FEATURE_CATALOG.filter((f) => sub.features?.includes(f.key))

  function save() {
    setError('')
    setSaved(false)
    startTransition(async () => {
      const result = await setBillingContact({ name, email })
      if (!result.success) {
        setError(result.error ?? 'The billing contact was not saved. Please try again.')
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <div className="space-y-5">
      <p className="rounded-xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
        Billing is not turned on yet. Nothing is charged, and no card is asked for. This page shows
        what {groupName} is on and who should get the bill when it is.
      </p>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{sub.plan_name ?? 'No plan'}</CardTitle>
            <SubscriptionStatusPill status={sub.status} />
          </div>
          <CardDescription>
            {standingLine(sub, {
              trialEnds: day(sub.trial_ends_on),
              renews: day(sub.renews_on),
              pastDueSince: day(sub.past_due_since),
            })}
          </CardDescription>
        </CardHeader>
        {sub.plan_name && (
          <CardContent className="space-y-3">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-[13px] text-muted-foreground">Price</dt>
                <dd className="text-sm text-foreground">{priceLine(sub)}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-muted-foreground">Billed</dt>
                <dd className="text-sm text-foreground">
                  {sub.billing_period === 'yearly' ? 'Once a year' : 'Every month'}
                </dd>
              </div>
              {sub.price_per_member_cents != null && (
                <div>
                  <dt className="text-[13px] text-muted-foreground">Members counted today</dt>
                  <dd className="text-sm text-foreground">
                    {sub.member_count}
                    <span className="text-muted-foreground"> · alumni are not counted</span>
                  </dd>
                </div>
              )}
              {bill != null && (
                <div>
                  <dt className="text-[13px] text-muted-foreground">
                    {sub.billing_period === 'yearly'
                      ? 'A year at today’s count'
                      : 'A month at today’s count'}
                  </dt>
                  <dd className="text-sm font-semibold text-foreground">
                    {formatCents(bill)}
                    {minimumApplies(sub, sub.member_count) && (
                      <span className="font-normal text-muted-foreground"> · the minimum</span>
                    )}
                  </dd>
                </div>
              )}
            </dl>
            {sub.billing_period === 'monthly' && yearlyLine(sub) && (
              <p className="text-[13px] text-muted-foreground">{yearlyLine(sub)}</p>
            )}
            <p className="text-[13px] text-muted-foreground">
              {included.length === 0
                ? 'Includes Home, Requirements, Polls and Documents.'
                : `Includes Home, Requirements, Polls, Documents, ${included.map((f) => f.label).join(', ')}.`}
            </p>
          </CardContent>
        )}
      </Card>

      <SubscriptionPeopleCard subscription={sub} approvals={approvals} />

      <Card>
        <CardHeader>
          <CardTitle>Billing contact</CardTitle>
          <CardDescription>
            Who gets the bill and the receipts for {groupName}. Pick someone who stays from year to
            year, such as an adviser, or keep it up to date when officers change.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="billing-name" className={S_LABEL}>
                  Name
                </label>
                <input
                  id="billing-name"
                  className={`${S_INPUT} w-full px-3.5 py-2.5`}
                  value={name}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(e) => {
                    setName(e.target.value)
                    setSaved(false)
                  }}
                />
              </div>
              <div>
                <label htmlFor="billing-email" className={S_LABEL}>
                  Email
                </label>
                <input
                  id="billing-email"
                  type="email"
                  className={`${S_INPUT} w-full px-3.5 py-2.5`}
                  value={email}
                  autoComplete="off"
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setSaved(false)
                  }}
                />
              </div>
            </div>
            {error && (
              <div role="alert" className={S_ERROR}>
                {error}
              </div>
            )}
            <div className="flex items-center gap-3">
              <button type="submit" className={S_PRIMARY} disabled={isPending}>
                {isPending ? 'Saving…' : 'Save contact'}
              </button>
              {saved && (
                <span role="status" className="text-[13px] text-success">
                  Saved
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment history</CardTitle>
          <CardDescription>Every payment made for this group.</CardDescription>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments yet.</p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {payments.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm text-foreground">{formatDay(p.paid_on, DATE)}</p>
                    {(p.description || p.member_count != null) && (
                      <p className="text-[13px] text-muted-foreground">
                        {[
                          p.description,
                          p.member_count != null ? `${p.member_count} members` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-foreground tabular-nums">
                    {formatCents(p.amount_cents)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
