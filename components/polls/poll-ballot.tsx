'use client'

import { ArrowDown, ArrowUp, Check, X } from 'lucide-react'
import { useEffect, useState, useTransition } from 'react'
import { castVote, getPollDetail } from '@/actions/polls.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FormDialog } from '@/components/ui/form-dialog'
import type { VoteData } from '@/lib/utils/voting/types'

type Props = {
  pollId: string
  onClose: () => void
}

export type BallotOption = {
  id: string
  label: string
  description: string | null
  sort_order: number
}

type Loaded = {
  title: string
  method: string
  options: BallotOption[]
  allowAbstain: boolean
  voted: boolean
}

const INSTRUCTIONS: Record<string, string> = {
  plurality: 'Pick one.',
  supermajority: 'Pick one.',
  approval: 'Pick every option you approve of.',
  rcv: 'Pick your choices in order, favorite first.',
}

export function PollBallot({ pollId, onClose }: Props) {
  const [isPending, startTransition] = useTransition()
  const [poll, setPoll] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    startTransition(async () => {
      const result = await getPollDetail({ pollId })
      if (result.success && result.data) {
        setPoll({
          title: result.data.poll.title,
          method: result.data.poll.voting_method,
          options: result.data.options,
          allowAbstain: result.data.poll.allow_abstain,
          voted: result.data.voted,
        })
      } else {
        setError('This poll could not be loaded. Close this window and try again.')
      }
    })
  }, [pollId])

  function submit(voteData: VoteData) {
    setError(null)
    startTransition(async () => {
      const result = await castVote({ pollId, voteData })
      if (result.success) onClose()
      else setError('Your vote was not recorded. Try again.')
    })
  }

  if (!poll) {
    return (
      <FormDialog
        title="Vote"
        onClose={onClose}
        footer={
          <button type="button" className={`${PILL} ${PILL_QUIET}`} onClick={onClose}>
            Close
          </button>
        }
      >
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
      </FormDialog>
    )
  }

  if (poll.voted) {
    return (
      <FormDialog
        title={poll.title}
        onClose={onClose}
        footer={
          <button type="button" className={`${PILL} ${PILL_QUIET}`} onClick={onClose}>
            Close
          </button>
        }
      >
        <p className="flex items-center gap-2 text-sm text-foreground">
          <Check size={16} className="text-brand" />
          You have already voted in this poll.
        </p>
      </FormDialog>
    )
  }

  return (
    <BallotForm
      title={poll.title}
      method={poll.method}
      options={poll.options}
      allowAbstain={poll.allowAbstain}
      pending={isPending}
      error={error}
      onSubmit={submit}
      onCancel={onClose}
    />
  )
}

const OPTION =
  'flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors'
const OPTION_OFF = 'border-border hover:bg-accent cursor-pointer'
const OPTION_ON = 'border-brand bg-brand/5 cursor-pointer'

export function BallotForm({
  title,
  method,
  options,
  allowAbstain,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  title: string
  method: string
  options: BallotOption[]
  allowAbstain: boolean
  pending: boolean
  error: string | null
  onSubmit: (voteData: VoteData) => void
  onCancel: () => void
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [approved, setApproved] = useState<Set<string>>(new Set())
  const [ranking, setRanking] = useState<string[]>([])
  const [abstain, setAbstain] = useState(false)

  const single = method === 'plurality' || method === 'supermajority'

  let voteData: VoteData | null = null
  if (abstain) voteData = { abstain: true }
  else if (single && selected) voteData = { optionId: selected }
  else if (method === 'approval' && approved.size > 0) voteData = { optionIds: [...approved] }
  else if (method === 'rcv' && ranking.length > 0) voteData = { ranking }

  function moveRank(optId: string, direction: 'up' | 'down') {
    const idx = ranking.indexOf(optId)
    if (idx === -1) return
    const next = [...ranking]
    const swap = direction === 'up' ? idx - 1 : idx + 1
    if (swap < 0 || swap >= next.length) return
    ;[next[idx], next[swap]] = [next[swap], next[idx]]
    setRanking(next)
  }

  const dimmed = abstain ? 'opacity-50' : ''

  return (
    <FormDialog
      title={title}
      description={INSTRUCTIONS[method]}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className={`${PILL} ${PILL_QUIET}`} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
            disabled={pending || !voteData}
            onClick={() => voteData && onSubmit(voteData)}
          >
            {pending ? 'Sending…' : 'Submit vote'}
          </button>
        </>
      }
    >
      {single && (
        <div className="space-y-2">
          {options.map((opt) => (
            <label
              key={opt.id}
              className={`${OPTION} ${selected === opt.id ? OPTION_ON : OPTION_OFF} ${dimmed}`}
            >
              <input
                type="radio"
                name="vote"
                checked={selected === opt.id}
                disabled={abstain}
                onChange={() => setSelected(opt.id)}
                className="accent-[var(--brand)]"
              />
              <span>
                <span className="block text-sm font-medium text-foreground">{opt.label}</span>
                {opt.description && (
                  <span className="block text-[13px] text-muted-foreground">{opt.description}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      )}

      {method === 'approval' && (
        <div className="space-y-2">
          {options.map((opt) => (
            <label
              key={opt.id}
              className={`${OPTION} ${approved.has(opt.id) ? OPTION_ON : OPTION_OFF} ${dimmed}`}
            >
              <input
                type="checkbox"
                checked={approved.has(opt.id)}
                disabled={abstain}
                onChange={() => {
                  const next = new Set(approved)
                  if (next.has(opt.id)) next.delete(opt.id)
                  else next.add(opt.id)
                  setApproved(next)
                }}
                className="accent-[var(--brand)]"
              />
              <span>
                <span className="block text-sm font-medium text-foreground">{opt.label}</span>
                {opt.description && (
                  <span className="block text-[13px] text-muted-foreground">{opt.description}</span>
                )}
              </span>
            </label>
          ))}
        </div>
      )}

      {method === 'rcv' && (
        <div className="space-y-4">
          {ranking.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                Your ranking
              </p>
              <ol className="space-y-2">
                {ranking.map((optId, i) => {
                  const label = options.find((o) => o.id === optId)?.label ?? ''
                  return (
                    <li key={optId} className={`${OPTION} border-brand bg-brand/5 py-2.5`}>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-foreground">
                        {i + 1}
                      </span>
                      <span className="flex-1 text-sm font-medium text-foreground">{label}</span>
                      <button
                        type="button"
                        aria-label={`Move ${label} up`}
                        onClick={() => moveRank(optId, 'up')}
                        disabled={i === 0}
                        className="rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${label} down`}
                        onClick={() => moveRank(optId, 'down')}
                        disabled={i === ranking.length - 1}
                        className="rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${label}`}
                        onClick={() => setRanking(ranking.filter((id) => id !== optId))}
                        className="rounded-full p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                      >
                        <X size={15} />
                      </button>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
          {ranking.length < options.length && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">
                {ranking.length === 0 ? 'Pick your first choice' : 'Add your next choice'}
              </p>
              <div className="space-y-2">
                {options
                  .filter((o) => !ranking.includes(o.id))
                  .map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRanking([...ranking, opt.id])}
                      disabled={abstain}
                      className={`${OPTION} ${OPTION_OFF} ${dimmed}`}
                    >
                      <span className="text-sm font-medium text-foreground">{opt.label}</span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {allowAbstain && (
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={abstain}
            onChange={() => {
              setAbstain(!abstain)
              setSelected(null)
              setApproved(new Set())
              setRanking([])
            }}
            className="accent-[var(--brand)]"
          />
          <span className="text-sm text-muted-foreground">Abstain from this vote</span>
        </label>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </FormDialog>
  )
}
