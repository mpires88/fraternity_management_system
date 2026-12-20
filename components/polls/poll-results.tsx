'use client'

import { useEffect, useState, useTransition } from 'react'
import { getPollDetail } from '@/actions/polls.action'
import { PILL, PILL_QUIET } from '@/components/home/pill-styles'
import { FormDialog } from '@/components/ui/form-dialog'
import type { PollResult } from '@/lib/utils/voting/types'

type Props = {
  pollId: string
  onClose: () => void
}

type Option = { id: string; label: string }

const SUBHEAD = 'text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'

export function PollResults({ pollId, onClose }: Props) {
  const [isPending, startTransition] = useTransition()
  const [title, setTitle] = useState('')
  const [method, setMethod] = useState('')
  const [options, setOptions] = useState<Option[]>([])
  const [results, setResults] = useState<PollResult | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    startTransition(async () => {
      const res = await getPollDetail({ pollId })
      if (res.success && res.data) {
        setTitle(res.data.poll.title)
        setMethod(res.data.poll.voting_method)
        setOptions(res.data.options)
        setResults(res.data.results)
      } else {
        setFailed(true)
      }
    })
  }, [pollId])

  return (
    <FormDialog
      title={title || 'Results'}
      description={title ? 'Results' : undefined}
      onClose={onClose}
      footer={
        <button type="button" className={`${PILL} ${PILL_QUIET}`} onClick={onClose}>
          Close
        </button>
      }
    >
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          The results could not be loaded. Close this window and try again.
        </p>
      )}
      {isPending && !results && <p className="text-sm text-muted-foreground">Loading…</p>}
      {results && <ResultsBody method={method} options={options} results={results} />}
    </FormDialog>
  )
}

export function ResultsBody({
  method,
  options,
  results,
}: {
  method: string
  options: Option[]
  results: PollResult
}) {
  const optionLabel = (id: string) => options.find((o) => o.id === id)?.label ?? id
  const counted = results.summary.totalBallots - results.summary.abstentions
  const showTally =
    results.tally && (method === 'plurality' || method === 'approval' || method === 'supermajority')

  return (
    <div className="space-y-5">
      {!results.quorumMet && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3">
          <p className="text-sm font-semibold text-destructive">Quorum was not met</p>
          <p className="text-[13px] text-muted-foreground">This vote has no valid result.</p>
        </div>
      )}

      {results.winner && (
        <div className="rounded-xl bg-brand/5 border border-brand/20 px-4 py-3">
          <p className={SUBHEAD}>Winner</p>
          <p className="text-lg font-semibold tracking-tight text-foreground">
            {optionLabel(results.winner)}
          </p>
        </div>
      )}

      {results.passed !== undefined && (
        <p className="text-sm font-semibold text-foreground">
          The motion {results.passed ? 'passed' : 'failed'}.
        </p>
      )}

      <div className="grid grid-cols-3 gap-2">
        {[
          ['Voted', results.summary.totalBallots],
          ['Eligible', results.summary.totalVoters],
          ['Abstained', results.summary.abstentions],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-muted px-3 py-2.5">
            <p className="text-lg font-semibold leading-tight text-foreground tabular-nums">
              {value}
            </p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {showTally && results.tally && (
        <div className="space-y-3">
          <p className={SUBHEAD}>Tally</p>
          {Object.entries(results.tally)
            .sort(([, a], [, b]) => b - a)
            .map(([optId, count]) => {
              const pct = counted > 0 ? Math.round((count / counted) * 100) : 0
              return (
                <div key={optId} className="space-y-1.5">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-medium text-foreground">{optionLabel(optId)}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {count} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
        </div>
      )}

      {results.rounds && results.rounds.length > 0 && method === 'rcv' && (
        <div className="space-y-2.5">
          <p className={SUBHEAD}>Rounds</p>
          {results.rounds.map((round) => (
            <div key={round.round} className="rounded-xl border border-border px-4 py-3">
              <p className="text-[13px] font-semibold text-foreground mb-1.5">
                Round {round.round}
                {round.eliminated && (
                  <span className="font-normal text-muted-foreground">
                    {' '}
                    · {optionLabel(round.eliminated)} eliminated
                  </span>
                )}
              </p>
              {Object.entries(round.counts)
                .sort(([, a], [, b]) => b - a)
                .map(([optId, count]) => (
                  <div key={optId} className="flex justify-between text-sm py-0.5">
                    <span className="text-foreground">{optionLabel(optId)}</span>
                    <span className="text-muted-foreground tabular-nums">{count}</span>
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
