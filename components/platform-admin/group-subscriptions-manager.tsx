'use client'

import { useRouter } from 'next/navigation'
import { Fragment, useState, useTransition } from 'react'
import { setGroupSubscription } from '@/actions/subscriptions.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_LABEL,
  S_PRIMARY,
  S_QUIET,
  SettingsSelect,
} from '@/components/admin/settings-card'
import { Input } from '@/components/platform-admin/pa-ui'
import { SubscriptionStatusPill } from '@/components/subscriptions/status-pill'
import { formatDay } from '@/lib/utils/dates'
import {
  type BillingPeriod,
  formatCents,
  type GroupSubscriptionRow,
  peopleCovered,
  periodCents,
  priceLine,
  STATUS_LABEL,
  SUBSCRIPTION_STATUSES,
  type SubscriptionPlan,
  type SubscriptionStatus,
} from '@/lib/utils/subscription'

const KEEP = 'keep'
const DATE = { month: 'short', day: 'numeric', year: 'numeric' } as const

type Draft = {
  plan: string
  status: SubscriptionStatus
  period: BillingPeriod
  trialEnds: string
  renews: string
}

function nextDate(row: GroupSubscriptionRow): string {
  if (row.status === 'trial' && row.trial_ends_on)
    return `Trial ends ${formatDay(row.trial_ends_on, DATE)}`
  if (row.status === 'past_due' && row.past_due_since)
    return `Overdue since ${formatDay(row.past_due_since, DATE)}`
  if (row.status === 'cancelled' && row.renews_on) return `Ends ${formatDay(row.renews_on, DATE)}`
  if (row.renews_on) return `Renews ${formatDay(row.renews_on, DATE)}`
  return '—'
}

/** Every group and what it is on. A platform admin moves a group here. */
export function GroupSubscriptionsManager({
  rows,
  plans,
}: {
  rows: GroupSubscriptionRow[]
  plans: SubscriptionPlan[]
}) {
  const router = useRouter()
  const [openId, setOpenId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function open(row: GroupSubscriptionRow) {
    setOpenId(row.group_id)
    setError('')
    setDraft({
      plan: KEEP,
      status: row.status,
      period: row.billing_period,
      trialEnds: row.trial_ends_on ?? '',
      renews: row.renews_on ?? '',
    })
  }

  function save(row: GroupSubscriptionRow) {
    if (!draft) return
    if (draft.status !== 'complimentary' && draft.plan === KEEP && !row.plan_name) {
      setError('Choose a plan first.')
      return
    }
    setError('')
    startTransition(async () => {
      const result = await setGroupSubscription({
        group_id: row.group_id,
        plan_id: draft.plan === KEEP || draft.status === 'complimentary' ? null : draft.plan,
        status: draft.status,
        billing_period: draft.period,
        trial_ends_on: draft.status === 'trial' && draft.trialEnds ? draft.trialEnds : null,
        renews_on:
          (draft.status === 'active' ||
            draft.status === 'past_due' ||
            draft.status === 'cancelled') &&
          draft.renews
            ? draft.renews
            : null,
      })
      if (!result.success) {
        setError(result.error ?? 'The change was not saved. Please try again.')
        return
      }
      setOpenId(null)
      setDraft(null)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Groups</CardTitle>
        <CardDescription>
          Every group and what it is on. Nothing is charged yet. “Payment overdue” or “Cancelled”
          limits a group only when Overdue payments, below, is turned on.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No groups yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-3.5 py-2.5">Group</th>
                  <th className="px-3.5 py-2.5">Plan</th>
                  <th className="px-3.5 py-2.5">Status</th>
                  <th className="px-3.5 py-2.5">Next date</th>
                  <th className="px-3.5 py-2.5">
                    <span className="sr-only">Change</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const offered = plans.filter(
                    (p) =>
                      p.is_active && p.applies_to === (row.is_primary ? 'primary' : 'secondary')
                  )
                  const bill = periodCents(row, row.member_count, row.billing_period)
                  const isOpen = openId === row.group_id && draft
                  return (
                    <Fragment key={row.group_id}>
                      <tr className="border-b border-border last:border-0 align-top">
                        <td className="px-3.5 py-3">
                          <p className="font-semibold text-foreground">{row.group_name}</p>
                          <p className="text-[13px] text-muted-foreground">
                            {row.organization_name}
                            {row.is_primary
                              ? ` · ${row.member_count} ${row.member_count === 1 ? 'member' : 'members'}`
                              : row.included_people != null
                                ? ` · ${row.people_count ?? 0} of ${peopleCovered(row)} people`
                                : ' · add-on group'}
                          </p>
                        </td>
                        <td className="px-3.5 py-3">
                          {row.plan_name ? (
                            <>
                              <p className="text-foreground">{row.plan_name}</p>
                              <p className="text-[13px] text-muted-foreground">
                                {bill == null
                                  ? priceLine(row)
                                  : `${formatCents(bill)} a ${row.billing_period === 'yearly' ? 'year' : 'month'}`}
                              </p>
                            </>
                          ) : (
                            <span className="text-muted-foreground">None</span>
                          )}
                        </td>
                        <td className="px-3.5 py-3">
                          <SubscriptionStatusPill status={row.status} />
                        </td>
                        <td className="px-3.5 py-3 text-foreground">{nextDate(row)}</td>
                        <td className="px-3.5 py-3 text-right">
                          <button
                            type="button"
                            className={S_QUIET}
                            aria-expanded={Boolean(isOpen)}
                            aria-label={`Change ${row.group_name}, ${row.organization_name}`}
                            onClick={() => (isOpen ? setOpenId(null) : open(row))}
                          >
                            {isOpen ? 'Close' : 'Change'}
                          </button>
                        </td>
                      </tr>
                      {isOpen && draft && (
                        <tr className="border-b border-border last:border-0 bg-brand/5">
                          <td colSpan={5} className="px-3.5 py-4">
                            <form
                              className="space-y-4"
                              onSubmit={(e) => {
                                e.preventDefault()
                                save(row)
                              }}
                            >
                              <div className="grid gap-4 md:grid-cols-3">
                                <div>
                                  <label htmlFor={`st-${row.group_id}`} className={S_LABEL}>
                                    Status
                                  </label>
                                  <SettingsSelect
                                    id={`st-${row.group_id}`}
                                    className="w-full"
                                    value={draft.status}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        status: e.target.value as SubscriptionStatus,
                                      })
                                    }
                                  >
                                    {SUBSCRIPTION_STATUSES.map((s) => (
                                      <option key={s} value={s}>
                                        {STATUS_LABEL[s]}
                                      </option>
                                    ))}
                                  </SettingsSelect>
                                </div>
                                {draft.status !== 'complimentary' && (
                                  <>
                                    <div>
                                      <label htmlFor={`pl-${row.group_id}`} className={S_LABEL}>
                                        Plan
                                      </label>
                                      <SettingsSelect
                                        id={`pl-${row.group_id}`}
                                        className="w-full"
                                        value={draft.plan}
                                        onChange={(e) =>
                                          setDraft({ ...draft, plan: e.target.value })
                                        }
                                      >
                                        <option value={KEEP}>
                                          {row.plan_name
                                            ? `Keep ${row.plan_name} as it is`
                                            : 'Choose a plan'}
                                        </option>
                                        {offered.map((p) => (
                                          <option key={p.id} value={p.id}>
                                            {p.name} at today's price ({priceLine(p)})
                                          </option>
                                        ))}
                                      </SettingsSelect>
                                    </div>
                                    <div>
                                      <label htmlFor={`bp-${row.group_id}`} className={S_LABEL}>
                                        Billed
                                      </label>
                                      <SettingsSelect
                                        id={`bp-${row.group_id}`}
                                        className="w-full"
                                        value={draft.period}
                                        onChange={(e) =>
                                          setDraft({
                                            ...draft,
                                            period: e.target.value as BillingPeriod,
                                          })
                                        }
                                      >
                                        <option value="monthly">Monthly</option>
                                        <option value="yearly">Yearly</option>
                                      </SettingsSelect>
                                    </div>
                                  </>
                                )}
                                {draft.status === 'trial' && (
                                  <div>
                                    <label htmlFor={`te-${row.group_id}`} className={S_LABEL}>
                                      Trial ends
                                    </label>
                                    <Input
                                      id={`te-${row.group_id}`}
                                      type="date"
                                      value={draft.trialEnds}
                                      onChange={(e) =>
                                        setDraft({ ...draft, trialEnds: e.target.value })
                                      }
                                    />
                                  </div>
                                )}
                                {(draft.status === 'active' ||
                                  draft.status === 'past_due' ||
                                  draft.status === 'cancelled') && (
                                  <div>
                                    <label htmlFor={`rn-${row.group_id}`} className={S_LABEL}>
                                      {draft.status === 'cancelled' ? 'Paid through' : 'Renews'}
                                    </label>
                                    <Input
                                      id={`rn-${row.group_id}`}
                                      type="date"
                                      value={draft.renews}
                                      onChange={(e) =>
                                        setDraft({ ...draft, renews: e.target.value })
                                      }
                                    />
                                  </div>
                                )}
                              </div>
                              <p className="text-[13px] text-muted-foreground">
                                {draft.status === 'cancelled'
                                  ? 'A cancelled group keeps working until the end of the period it paid for, then is locked if Overdue payments is on. With no date it is locked at once. '
                                  : ''}
                                {draft.status === 'complimentary'
                                  ? 'Complimentary removes the plan; the group is not charged.'
                                  : 'Choosing a plan gives the group that plan as it is today. Keeping it leaves the price and features the group already has.'}
                                {row.billing_email
                                  ? ` Bills go to ${row.billing_name ? `${row.billing_name}, ` : ''}${row.billing_email}.`
                                  : ' This group has not named a billing contact.'}
                              </p>
                              {error && (
                                <div role="alert" className={S_ERROR}>
                                  {error}
                                </div>
                              )}
                              <button type="submit" className={S_PRIMARY} disabled={isPending}>
                                {isPending ? 'Saving…' : 'Save'}
                              </button>
                            </form>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
