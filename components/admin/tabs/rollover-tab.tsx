'use client'

import { Check, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState, useTransition } from 'react'
import { getRolloverChecklist, turnoverPositions } from '@/actions/term-rollover.action'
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
        (result.success ? null : result.error) ?? 'Failed to load rollover status — try again'
      )
    }
  }, [])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  if (!status && !error) {
    return <div className="text-sm text-muted-foreground">Loading rollover status...</div>
  }

  const isStepDone = (s: RolloverStep) => (s.manual ? manualChecked.has(s.key) : s.done)
  const completedCount = status ? status.steps.filter(isStepDone).length : 0

  return (
    <div className="space-y-6">
      {error && (
        <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
          {error}{' '}
          <button type="button" onClick={() => loadStatus()} className="underline">
            Retry
          </button>
        </div>
      )}

      {status && (
        <>
          <div>
            <h3 className="text-lg font-semibold">Term Rollover</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {status.currentTerm ? `Current term: ${status.currentTerm.name}` : 'No active term'}
              {status.nextTerm && ` · Next: ${status.nextTerm.name}`}
            </p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {completedCount} of {status.steps.length} steps complete
            </p>
          </div>

          <div className="space-y-3">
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
                  <div className="mt-2">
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
                        className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
                      >
                        Assign New Officers
                      </button>
                    )}
                  </div>
                )}
              </StepRow>
            ))}
          </div>
        </>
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
  const parentSlug = org.parentOrg?.slug ?? org.org.slug
  const groupPath = `/${parentSlug}/${org.org.slug}/${org.group.slug}`

  return (
    <div className="flex gap-3 items-start">
      <div className="mt-0.5 shrink-0">
        {onManualToggle ? (
          <input
            type="checkbox"
            checked={done}
            onChange={onManualToggle}
            aria-label={`Mark "${step.label}" as done`}
            className="w-4 h-4 mt-0.5 rounded"
          />
        ) : done ? (
          <div className="w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
            <Check size={12} className="text-green-600 dark:text-green-400" />
          </div>
        ) : (
          <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30 flex items-center justify-center">
            <span className="text-[10px] font-medium text-muted-foreground">{index + 1}</span>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`text-sm font-medium ${done ? 'text-muted-foreground line-through' : ''}`}
          >
            {step.label}
          </span>
          {step.href && (
            <Link
              href={`${groupPath}${step.href}`}
              aria-label={`Open ${step.label}`}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ExternalLink size={12} />
            </Link>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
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
        ? 'No new officers selected. This ENDS every current position assignment and leaves all positions vacant. Continue?'
        : `This appoints ${holders.length} new holder${holders.length !== 1 ? 's' : ''} for ${nextTermName} and ENDS every current position assignment (positions without a selection become vacant). ${handoverNote} Continue?`
    if (!confirm(message)) return

    setSubmitting(true)
    try {
      const result = await turnoverPositions({
        next_term_id: nextTermId,
        holders,
      })
      if (result.success) {
        onComplete()
      } else {
        onError(result.error ?? 'Turnover failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border border-border rounded-lg p-3">
      <div className="text-xs font-medium text-muted-foreground">
        Select the incoming holder for each position. Submitting ends every outgoing officer's
        assignment and starts the selected ones for the new term — positions left blank become
        vacant. {handoverNote}
      </div>
      <div className="space-y-2">
        {positions.map((pos) => (
          <div key={pos.id} className="flex items-center gap-2">
            <label htmlFor={`turnover-${pos.id}`} className="text-sm w-40 truncate">
              {pos.title}
            </label>
            <select
              id={`turnover-${pos.id}`}
              value={assignments[pos.id] ?? ''}
              onChange={(e) => setHolder(pos.id, e.target.value)}
              className="flex-1 rounded-md border border-input bg-background px-2 py-1 text-xs"
            >
              <option value="">Vacant</option>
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
          className="text-xs px-3 py-1.5 text-muted-foreground hover:bg-muted rounded transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="text-xs px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {submitting ? 'Turning over...' : 'Complete Turnover'}
        </button>
      </div>
    </form>
  )
}
