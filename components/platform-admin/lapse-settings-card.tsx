'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  setPeopleLimitEnabled,
  setPlanFeaturesEnabled,
  updateLapseSettings,
} from '@/actions/subscriptions.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
  S_LABEL,
  S_PRIMARY,
} from '@/components/admin/settings-card'
import { Input, PA_PILL } from '@/components/platform-admin/pa-ui'

/**
 * What an overdue payment does to a group. Off to start: while it is off
 * a "Payment overdue" status is a label and nothing more.
 */
export function LapseSettingsCard({
  enabled,
  readOnlyDays,
  lockDays,
  overdueCount,
}: {
  enabled: boolean
  readOnlyDays: number
  lockDays: number
  /** groups marked overdue or cancelled right now, which turning this on would affect */
  overdueCount: number
}) {
  const router = useRouter()
  const [on, setOn] = useState(enabled)
  const [readOnly, setReadOnly] = useState(String(readOnlyDays))
  const [lock, setLock] = useState(String(lockDays))
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()

  function save() {
    const r = Number(readOnly)
    const l = Number(lock)
    if (!Number.isInteger(r) || r < 0 || !Number.isInteger(l) || l < 0)
      return setError('Enter whole numbers of days.')
    if (l < r) return setError('The lock cannot come before read-only.')
    setError('')
    setSaved(false)
    startTransition(async () => {
      const result = await updateLapseSettings({ enabled: on, readOnlyDays: r, lockDays: l })
      if (!result.success) {
        setError(result.error ?? 'The settings were not saved. Please try again.')
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Overdue payments</CardTitle>
          <span
            className={`${PA_PILL} ${enabled ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}
          >
            {enabled ? 'On' : 'Off'}
          </span>
        </div>
        <CardDescription>
          What happens to a group marked “Payment overdue” or “Cancelled”. Off to start, and while
          it is off the status limits nothing. Each group stands on its own, and nothing is ever
          deleted.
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
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p id="lapse-switch" className="text-sm font-medium text-foreground">
                Limit groups with an overdue payment
              </p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                First the group’s admins see a warning. Then nothing can be added or changed. Then
                the group is locked: members see a notice, and admins reach only Settings to fix
                billing. An emergency house issue can be reported throughout. A group set to
                “Cancelled” keeps working until the end of the period it paid for, then is locked.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              aria-labelledby="lapse-switch"
              onClick={() => {
                setOn(!on)
                setSaved(false)
              }}
              className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-brand' : 'bg-input'}`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${on ? 'translate-x-4' : ''}`}
              />
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="lapse-read-only" className={S_LABEL}>
                Read-only after (days overdue)
              </label>
              <Input
                id="lapse-read-only"
                type="number"
                min={0}
                max={365}
                value={readOnly}
                onChange={(e) => {
                  setReadOnly(e.target.value)
                  setSaved(false)
                }}
              />
            </div>
            <div>
              <label htmlFor="lapse-lock" className={S_LABEL}>
                Locked after (days overdue)
              </label>
              <Input
                id="lapse-lock"
                type="number"
                min={0}
                max={730}
                value={lock}
                onChange={(e) => {
                  setLock(e.target.value)
                  setSaved(false)
                }}
              />
            </div>
          </div>
          {on && !enabled && overdueCount > 0 && (
            <p className="rounded-xl bg-warning/10 px-3.5 py-2.5 text-[13px] text-foreground">
              {overdueCount === 1
                ? '1 group is marked overdue or cancelled now and will be limited as soon as you save.'
                : `${overdueCount} groups are marked overdue or cancelled now and will be limited as soon as you save.`}
            </p>
          )}
          {error && (
            <div role="alert" className={S_ERROR}>
              {error}
            </div>
          )}
          <div className="flex items-center gap-3">
            <button type="submit" className={S_PRIMARY} disabled={isPending}>
              {isPending ? 'Saving…' : 'Save'}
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
  )
}

/**
 * Whether a plan hides the features it leaves out. Off to start: until
 * then a plan's features are only a record.
 */
export function PlanFeaturesCard({ enabled, onPlan }: { enabled: boolean; onPlan: number }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function toggle() {
    setError('')
    startTransition(async () => {
      const result = await setPlanFeaturesEnabled({ enabled: !enabled })
      if (!result.success) {
        setError(result.error ?? 'The setting was not saved. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Features by plan</CardTitle>
          <span
            className={`${PA_PILL} ${enabled ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}
          >
            {enabled ? 'On' : 'Off'}
          </span>
        </div>
        <CardDescription>
          Each plan lists the features it includes. Off to start, and while it is off that list is
          only a record.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p id="plan-features-switch" className="text-sm font-medium text-foreground">
              Hide features a group’s plan leaves out
            </p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              A group on a plan sees only that plan’s features, in the menu and by address. Nothing
              is deleted, and the group’s own on and off choices are kept. Complimentary groups are
              not affected.
              {onPlan > 0 &&
                (onPlan === 1
                  ? ' 1 group is on a plan now.'
                  : ` ${onPlan} groups are on a plan now.`)}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-labelledby="plan-features-switch"
            onClick={toggle}
            disabled={isPending}
            className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${enabled ? 'bg-brand' : 'bg-input'}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${enabled ? 'translate-x-4' : ''}`}
            />
          </button>
        </div>
        {error && (
          <div role="alert" className={S_ERROR}>
            {error}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Whether an add-on group is held to the people its plan covers. Off to
 * start: until then the count is shown and nothing is refused.
 */
export function PeopleLimitCard({ enabled, overCount }: { enabled: boolean; overCount: number }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function toggle() {
    setError('')
    startTransition(async () => {
      const result = await setPeopleLimitEnabled({ enabled: !enabled })
      if (!result.success) {
        setError(result.error ?? 'The setting was not saved. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Limit on people</CardTitle>
          <span
            className={`${PA_PILL} ${enabled ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}
          >
            {enabled ? 'On' : 'Off'}
          </span>
        </div>
        <CardDescription>
          A flat-price plan can cover a number of people. Each plan says who counts: people who hold
          an office or an admin role, or every current member as well. Off to start, and while it is
          off groups only see the count.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p id="people-switch" className="text-sm font-medium text-foreground">
              Hold groups to their plan’s limit
            </p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Adding one more person who counts is refused once the plan is full, until an admin of
              that group approves the extra cost under Settings, Subscription.
              {overCount > 0 &&
                (overCount === 1
                  ? ' 1 group is over its limit now; it keeps the people it has.'
                  : ` ${overCount} groups are over their limit now; they keep the people they have.`)}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-labelledby="people-switch"
            onClick={toggle}
            disabled={isPending}
            className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${enabled ? 'bg-brand' : 'bg-input'}`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${enabled ? 'translate-x-4' : ''}`}
            />
          </button>
        </div>
        {error && (
          <div role="alert" className={S_ERROR}>
            {error}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
