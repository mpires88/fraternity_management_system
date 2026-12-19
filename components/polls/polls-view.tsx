'use client'

import { BarChart3, FileEdit, Plus, Vote } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type ReactNode, useState, useTransition } from 'react'
import { addParticipants, closePoll, createPoll, publishPoll } from '@/actions/polls.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { DeadlineText } from '@/components/ui/zoned-time'
import type { PollRow } from '@/dal/polls'
import { PollBallot } from './poll-ballot'
import { FIELD_INPUT, FIELD_LABEL, PollDialog } from './poll-dialog'
import { PollResults } from './poll-results'

type Props = {
  polls: PollRow[]
  isAdmin: boolean
  members: { id: string; full_name: string }[]
  groupName: string
}

type Kind = 'open' | 'draft' | 'closed'

function kindOf(poll: PollRow): Kind {
  if (poll.lifecycle === 'draft') return 'draft'
  if (poll.lifecycle === 'published' && poll.status === 'open') return 'open'
  return 'closed'
}

function methodText(poll: PollRow): string {
  switch (poll.voting_method) {
    case 'plurality':
      return 'Pick one'
    case 'approval':
      return 'Pick any number'
    case 'rcv':
      return 'Ranked choice'
    case 'supermajority': {
      const threshold = Number(poll.method_settings?.threshold)
      return Number.isFinite(threshold) && threshold > 0
        ? `Motion · needs ${Math.round(threshold * 1000) / 10}% to pass`
        : 'Motion'
    }
    default:
      return poll.voting_method
  }
}

const TILE: Record<Kind, { icon: typeof Vote; className: string }> = {
  open: { icon: Vote, className: 'bg-brand/10 text-brand' },
  draft: { icon: FileEdit, className: 'bg-muted text-muted-foreground' },
  closed: { icon: BarChart3, className: 'bg-muted text-muted-foreground' },
}

export function PollsView({ polls, isAdmin, members, groupName }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showCreate, setShowCreate] = useState(false)
  const [activePollId, setActivePollId] = useState<string | null>(null)
  const [showResults, setShowResults] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function run(action: () => Promise<{ success: boolean }>, failure: string) {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (!result.success) setError(failure)
      router.refresh()
    })
  }

  const open = polls.filter((p) => kindOf(p) === 'open')
  const drafts = polls.filter((p) => kindOf(p) === 'draft')
  const closed = polls.filter((p) => kindOf(p) === 'closed')

  function actions(poll: PollRow): ReactNode {
    const kind = kindOf(poll)
    return (
      <>
        {kind === 'open' && isAdmin && (
          <button
            type="button"
            className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
            disabled={isPending}
            onClick={() =>
              run(() => closePoll({ pollId: poll.id }), `"${poll.title}" could not be closed.`)
            }
          >
            Close voting
          </button>
        )}
        {kind === 'open' && (
          <button
            type="button"
            className={`${PILL} ${PILL_BRAND}`}
            onClick={() => setActivePollId(poll.id)}
          >
            Vote
          </button>
        )}
        {kind === 'draft' && isAdmin && (
          <>
            <button
              type="button"
              className={`${PILL} ${PILL_QUIET} disabled:opacity-50`}
              disabled={isPending}
              onClick={() =>
                run(
                  () => addParticipants({ pollId: poll.id, personIds: members.map((m) => m.id) }),
                  `Members could not be added to "${poll.title}".`
                )
              }
            >
              Add all members
            </button>
            <button
              type="button"
              className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
              disabled={isPending}
              onClick={() =>
                run(
                  () => publishPoll({ pollId: poll.id }),
                  `"${poll.title}" could not be opened for voting.`
                )
              }
            >
              Open voting
            </button>
          </>
        )}
        {poll.status === 'closed' && (
          <button
            type="button"
            className={`${PILL} ${PILL_QUIET}`}
            onClick={() => setShowResults(poll.id)}
          >
            See results
          </button>
        )}
      </>
    )
  }

  const section = (title: string, hint: string | null, rows: PollRow[]) =>
    rows.length > 0 && (
      <section>
        <h2 className="text-base font-semibold tracking-tight text-foreground mb-2.5">
          {title} <span className="text-sm font-normal text-muted-foreground">{rows.length}</span>
        </h2>
        {hint && <p className="text-[13px] text-muted-foreground -mt-1.5 mb-2.5">{hint}</p>}
        <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
          {rows.map((poll) => {
            const kind = kindOf(poll)
            const Icon = TILE[kind].icon
            return (
              <li key={poll.id} className="flex items-center gap-3.5 px-4 py-3.5 md:px-5">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TILE[kind].className}`}
                >
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-foreground truncate">{poll.title}</p>
                  {poll.description && (
                    <p className="text-sm text-muted-foreground truncate">{poll.description}</p>
                  )}
                  <p className="text-[13px] text-muted-foreground mt-0.5">
                    {methodText(poll)}
                    {poll.quorum ? ` · Quorum ${poll.quorum}` : ''}
                    {poll.vote_privacy === 'private' ? ' · Secret ballot' : ''}
                    {kind === 'open' && poll.closes_at && (
                      <>
                        {' · Closes '}
                        <DeadlineText iso={poll.closes_at} />
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">{actions(poll)}</div>
              </li>
            )
          })}
        </ul>
      </section>
    )

  return (
    <div>
      <div className="mb-6 flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
            Polls
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Votes and motions in {groupName}.</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            className={`${PILL} ${PILL_BRAND} gap-1.5`}
            onClick={() => setShowCreate(true)}
          >
            <Plus size={15} />
            New poll
          </button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {polls.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center">
          <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Vote size={20} />
          </span>
          <p className="text-[15px] font-semibold text-foreground">No polls yet</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isAdmin
              ? 'Start one with New poll. It stays a draft until you open voting.'
              : 'When a vote is opened, it will show up here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-7">
          {section('Open for voting', null, open)}
          {open.length === 0 && (
            <p className="rounded-2xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground">
              Nothing is open for voting right now.
            </p>
          )}
          {section('Drafts', 'Add the members who can vote, then open voting.', drafts)}
          {section('Closed', null, closed)}
        </div>
      )}

      {showCreate && (
        <CreatePollDialog
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            router.refresh()
          }}
        />
      )}

      {activePollId && (
        <PollBallot
          pollId={activePollId}
          onClose={() => {
            setActivePollId(null)
            router.refresh()
          }}
        />
      )}

      {showResults && <PollResults pollId={showResults} onClose={() => setShowResults(null)} />}
    </div>
  )
}

function CreatePollDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [isPending, startTransition] = useTransition()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [method, setMethod] = useState('plurality')
  const [privacy, setPrivacy] = useState('public')
  const [quorum, setQuorum] = useState('')
  const [threshold, setThreshold] = useState('0.667')
  const [options, setOptions] = useState([
    { key: 0, value: '' },
    { key: 1, value: '' },
  ])
  const [nextKey, setNextKey] = useState(2)
  const [error, setError] = useState<string | null>(null)

  function addOption() {
    setOptions([...options, { key: nextKey, value: '' }])
    setNextKey(nextKey + 1)
  }

  function handleSubmit() {
    const validOptions = options.filter((o) => o.value.trim())
    if (!title.trim() || validOptions.length < 2) return

    setError(null)
    startTransition(async () => {
      const result = await createPoll({
        title: title.trim(),
        description: description.trim() || undefined,
        voting_method: method,
        vote_privacy: privacy,
        quorum: quorum ? Number.parseInt(quorum, 10) : undefined,
        method_settings:
          method === 'supermajority' ? { threshold: Number.parseFloat(threshold) } : {},
        options: validOptions.map((o) => ({ label: o.value.trim() })),
      })
      if (result.success) onCreated()
      else setError('The poll was not created. Try again.')
    })
  }

  const ready = Boolean(title.trim()) && options.filter((o) => o.value.trim()).length >= 2

  return (
    <PollDialog
      title="New poll"
      description="It is saved as a draft. Nobody can vote until you open voting."
      onClose={onClose}
      footer={
        <>
          <button type="button" className={`${PILL} ${PILL_QUIET}`} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
            disabled={isPending || !ready}
            onClick={handleSubmit}
          >
            {isPending ? 'Saving…' : 'Save draft'}
          </button>
        </>
      }
    >
      <label className="block">
        <span className={FIELD_LABEL}>Title</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={FIELD_INPUT}
          placeholder="e.g. Spring formal venue"
        />
      </label>

      <label className="block">
        <span className={FIELD_LABEL}>Description (optional)</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={FIELD_INPUT}
          rows={2}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={FIELD_LABEL}>How people vote</span>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className={FIELD_INPUT}
          >
            <option value="plurality">Pick one</option>
            <option value="approval">Pick any number</option>
            <option value="supermajority">Motion</option>
            <option value="rcv">Ranked choice</option>
          </select>
        </label>
        <label className="block">
          <span className={FIELD_LABEL}>Ballots</span>
          <select
            value={privacy}
            onChange={(e) => setPrivacy(e.target.value)}
            className={FIELD_INPUT}
          >
            <option value="public">Open</option>
            <option value="private">Secret ballot</option>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={FIELD_LABEL}>Quorum (optional)</span>
          <input
            type="number"
            min={1}
            value={quorum}
            onChange={(e) => setQuorum(e.target.value)}
            className={FIELD_INPUT}
            placeholder="Votes needed"
          />
        </label>
        {method === 'supermajority' && (
          <label className="block">
            <span className={FIELD_LABEL}>Needed to pass</span>
            <select
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className={FIELD_INPUT}
            >
              <option value="0.5">Simple majority (50%)</option>
              <option value="0.667">Two-thirds (66.7%)</option>
              <option value="0.75">Three-quarters (75%)</option>
            </select>
          </label>
        )}
      </div>

      <div>
        <span className={FIELD_LABEL}>Options (at least two)</span>
        <div className="space-y-2">
          {options.map((opt, i) => (
            <input
              key={opt.key}
              aria-label={`Option ${i + 1}`}
              value={opt.value}
              onChange={(e) => {
                const next = [...options]
                next[i] = { ...opt, value: e.target.value }
                setOptions(next)
              }}
              className={FIELD_INPUT}
              placeholder={`Option ${i + 1}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={addOption}
          className="mt-2 text-[13px] font-semibold text-brand hover:underline"
        >
          + Add option
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </PollDialog>
  )
}
