'use client'

import { Check, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState, useTransition } from 'react'
import { getRolloverChecklist, turnoverPositions } from '@/actions/term-rollover.action'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  S_ERROR,
} from '@/components/admin/settings-card'
import { usePeopleLimitPrompt } from '@/components/subscriptions/people-limit-prompt'
import type { PositionRow } from '@/dal/positions'
import type { RolloverStatus, RolloverStep } from '@/dal/term-rollover'
import { type OrgContextValue, useOrg } from '@/lib/context/org-context'
import { handoverDays } from '@/lib/utils/settings'

type Member = { id: string; name: string }

export function RolloverTab({
  positions,
  members,
}: {
  positions: PositionRow[]
  members: Member[]
}) {
  const org = useOrg()
  const [isPending, startTransition] = useTransition()
  const [status, setStatus] = useState<RolloverStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showTurnover, setShowTurnover] = useState(false)
  // Manual check-offs (elections) — session-only by design: the wizard is
  // stateless, nothing is persisted
  const [manualChecked, setManualChecked] = useState<Set<string>>(new Set())

  const loadStatus = useCallback(async () => {
    const result = await getRolloverChecklist()
    if (result.success && result.data) {
      setStatus(result.data)
      setError(null)
    } else {
      setError(
        (result.success ? null : result.error) ??
          'Could not load the rollover checklist. Please try again.'
      )
    }
  }, [])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  if (!status && !error) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Loading the checklist…
        </CardContent>
      </Card>
    )
  }

  const isStepDone = (s: RolloverStep) => (s.manual ? manualChecked.has(s.key) : s.done)
  const completedCount = status ? status.steps.filter(isStepDone).length : 0

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className={S_ERROR}>
          {error}{' '}
          <button type="button" onClick={() => loadStatus()} className="font-semibold underline">
            Try again
          </button>
        </div>
      )}

      {status && (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <CardTitle>New term rollover</CardTitle>
                <CardDescription>
                  The steps for moving from one term to the next.{' '}
                  {status.currentTerm
                    ? `Current term: ${status.currentTerm.name}.`
                    : 'There is no current term.'}
                  {status.nextTerm && ` Next: ${status.nextTerm.name}.`}
                </CardDescription>
              </div>
              <span className="rounded-full bg-muted px-3 py-1 text-[13px] font-semibold text-foreground whitespace-nowrap">
                {completedCount} of {status.steps.length} done
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{
                  width: `${status.steps.length ? (completedCount / status.steps.length) * 100 : 0}%`,
                }}
              />
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-border py-1 md:pb-2">
            {status.steps.map((step, i) => (
              <StepRow
                key={step.key}
                step={step}
                done={isStepDone(step)}
                index={i}
                org={org}
                onManualToggle={
                  step.manual
                    ? () =>
                        setManualChecked((prev) => {
                          const next = new Set(prev)
                          if (next.has(step.key)) {
                            next.delete(step.key)
                          } else {
                            next.add(step.key)
                          }
                          return next
                        })
                    : undefined
                }
              >
                {step.key === 'position_turnover' && !step.done && status.nextTerm && (
                  <div className="mt-3">
                    {showTurnover ? (
                      <TurnoverForm
                        positions={positions}
                        members={members}
                        nextTermId={status.nextTerm.id}
                        nextTermName={status.nextTerm.name}
                        onComplete={() => {
                          setShowTurnover(false)
                          startTransition(() => loadStatus())
                        }}
                        onCancel={() => setShowTurnover(false)}
                        onError={setError}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowTurnover(true)}
                        disabled={isPending}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
                      >
                        Choose the new officers
                      </button>
                    )}
                  </div>
                )}
              </StepRow>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ── Step Row ───────────────────────────────────────────────────────────────

function StepRow({
  step,
  done,
  index,
  org,
  onManualToggle,
  children,
}: {
  step: RolloverStep
  done: boolean
  index: number
  org: OrgContextValue
  onManualToggle?: () => void
  children?: React.ReactNode
}) {
  const groupPath = `/${org.org.code}/${org.group.slug}`

  return (
    <div className="flex items-start gap-3.5 py-3.5">
      <div className="shrink-0">
        {onManualToggle ? (
          <input
            type="checkbox"
            checked={done}
            onChange={onManualToggle}
            aria-label={`Mark "${step.label}" as done`}
            className="m-1 h-5 w-5 rounded border-border accent-[var(--brand)]"
          />
        ) : done ? (
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
            <Check size={15} className="text-emerald-700 dark:text-emerald-400" />
          </div>
        ) : (
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand/10">
            <span className="text-[13px] font-semibold text-brand">{index + 1}</span>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`text-sm font-semibold ${done ? 'text-muted-foreground' : 'text-foreground'}`}
          >
            {step.label}
          </span>
          {step.href && (
            <Link
              href={`${groupPath}${step.href}`}
              aria-label={`Open ${step.label}`}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline"
            >
              Open <ExternalLink size={12} />
            </Link>
          )}
        </div>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{step.description}</p>
        {children}
      </div>
    </div>
  )
}

// ── Turnover Form ──────────────────────────────────────────────────────────

function TurnoverForm({
  positions,
  members,
  nextTermId,
  nextTermName,
  onComplete,
  onCancel,
  onError,
}: {
  positions: PositionRow[]
  members: Member[]
  nextTermId: string
  nextTermName: string
  onComplete: () => void
  onCancel: () => void
  onError: (msg: string) => void
}) {
  const [assignments, setAssignments] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const { guard, prompt } = usePeopleLimitPrompt()
  const days = handoverDays(useOrg().effectiveSettings)
  const handoverNote =
    days === 0
      ? 'Outgoing officers lose their access today.'
      : `Outgoing officers keep their access for ${days} more day${days !== 1 ? 's' : ''} so they can help with the handover.`

  function setHolder(positionId: string, personId: string) {
    setAssignments((prev) => ({ ...prev, [positionId]: personId }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const holders = Object.entries(assignments)
      .filter(([, personId]) => personId !== '')
      .map(([position_id, person_id]) => ({ position_id, person_id }))

    // Turnover is a two-part, hard-to-undo operation — say exactly what
    // happens before doing it
    const message =
      holders.length === 0
        ? "You have not chosen any new officers. This ends every current officer's position and leaves all positions empty. Continue?"
        : `This puts ${holders.length} new officer${holders.length !== 1 ? 's' : ''} in place for ${nextTermName} and ends every current officer's position. Positions you left empty stay empty. ${handoverNote} Continue?`
    if (!confirm(message)) return

    setSubmitting(true)
    try {
      const result = await guard(() =>
        turnoverPositions({
          next_term_id: nextTermId,
          holders,
        })
      )
      if (result.success) {
        onComplete()
      } else {
        onError(result.error ?? 'The handover did not go through. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-border bg-muted/30 p-4 md:p-5"
    >
      <p className="text-[13px] text-muted-foreground">
        Pick who takes each position for {nextTermName}. When you finish, every current officer's
        position ends and the people you picked start. Positions you leave empty stay empty.{' '}
        {handoverNote}
      </p>
      <div className="space-y-2">
        {positions.map((pos) => (
          <div key={pos.id} className="flex items-center gap-3">
            <label
              htmlFor={`turnover-${pos.id}`}
              className="w-44 shrink-0 truncate text-sm font-semibold text-foreground"
            >
              {pos.title}
            </label>
            <select
              id={`turnover-${pos.id}`}
              value={assignments[pos.id] ?? ''}
              onChange={(e) => setHolder(pos.id, e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
            >
              <option value="">Nobody (leave empty)</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-foreground hover:bg-accent disabled:opacity-50 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold whitespace-nowrap text-brand-foreground hover:bg-brand-hover disabled:opacity-50 transition-colors"
        >
          {submitting ? 'Working…' : 'Finish the handover'}
        </button>
      </div>
      {prompt}
    </form>
  )
}
