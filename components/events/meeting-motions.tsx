'use client'

import { Check, Vote } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useState, useTransition } from 'react'
import {
  cancelMotionVote,
  castMotionVote,
  closeMotionVote,
  openMotionVote,
  saveMotion,
} from '@/actions/meetings.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL } from '@/components/ui/form-dialog'
import {
  countedResult,
  countLine,
  HOW_LABELS,
  MAX_MOTION_WORDING,
  type MeetingMotions,
  type Motion,
  type MotionDraft,
  type MotionHow,
  type MotionPassing,
  type MotionResult,
  motionProblem,
  motionSentence,
  openVotes,
  PASSING_LABELS,
  RESULT_LABELS,
} from '@/lib/utils/motions'

const CARD = 'rounded-2xl border border-border bg-card'
const SMALL = 'h-9 px-3.5 text-[13px]'
const ERROR = 'text-[13px] text-destructive'
const REFRESH_MS = 10_000

type Result = { success: boolean; error?: string }

/** Re-reads the page every few seconds while a vote may be going on. */
function useLiveRefresh(on: boolean) {
  const router = useRouter()
  useEffect(() => {
    if (!on) return
    const timer = setInterval(() => router.refresh(), REFRESH_MS)
    return () => clearInterval(timer)
  }, [on, router])
}

/** Yes / No / Abstain on an open vote, for a member in the room. */
function VoteButtons({
  eventId,
  itemId,
  motion,
  inTheRoom,
}: {
  eventId: string
  itemId: string
  motion: Motion
  inTheRoom: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [cast, setCast] = useState(false)

  if (motion.i_voted || cast) {
    return (
      <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-success">
        <Check size={14} />
        Your vote is in
      </p>
    )
  }
  if (!inTheRoom) {
    return (
      <p className="text-[13px] text-muted-foreground">
        Only members marked present at this meeting can vote.
      </p>
    )
  }

  function vote(choice: 'yes' | 'no' | 'abstain') {
    setError('')
    startTransition(async () => {
      const result = await castMotionVote({ eventId, itemId, choice })
      if (!result.success) {
        setError(result.error ?? 'Your vote could not be recorded')
        return
      }
      setCast(true)
      router.refresh()
    })
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => vote('yes')}
          className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
        >
          Yes
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => vote('no')}
          className={`${PILL} ${PILL_QUIET} disabled:opacity-60`}
        >
          No
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => vote('abstain')}
          className={`${PILL} ${PILL_QUIET} disabled:opacity-60`}
        >
          Abstain
        </button>
      </div>
      <p className="mt-1.5 text-[13px] text-muted-foreground">
        {motion.secret
          ? 'A secret ballot: nobody sees how you voted. You vote once and cannot change it.'
          : 'How you voted is visible once the vote closes. You vote once and cannot change it.'}
      </p>
      {error && (
        <p role="alert" className={`${ERROR} mt-1`}>
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * The votes open right now, on the event's page while the meeting is going
 * on. The page re-reads itself, so a vote appears without a reload.
 */
export function MeetingVotesCard({
  eventId,
  motions,
}: {
  eventId: string
  motions: MeetingMotions | null
}) {
  useLiveRefresh(true)
  const open = openVotes(motions)

  return (
    <section className={`${CARD} p-5`} aria-live="polite">
      <h2 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
        <Vote size={16} className="text-brand" />
        {open.length > 0 ? 'Vote now' : 'Votes'}
      </h2>
      {open.length === 0 ? (
        <p className="mt-1 text-[13px] text-muted-foreground">
          No vote is open right now. When one is opened it appears here within a few seconds.
        </p>
      ) : (
        <ul className="mt-3 space-y-5">
          {open.map(([itemId, m]) => (
            <li key={itemId}>
              <p className="text-sm font-semibold text-foreground">
                {m.wording?.trim() || m.title}
              </p>
              <p className="mb-2.5 text-[13px] text-muted-foreground">
                {PASSING_LABELS[m.passing]} of those voting is needed.
              </p>
              <VoteButtons
                eventId={eventId}
                itemId={itemId}
                motion={m}
                inTheRoom={motions?.in_the_room ?? false}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Search-as-you-type among the members marked present. */
function PersonPicker({
  label,
  value,
  people,
  disabled,
  onChange,
}: {
  label: string
  value: string | null
  people: { id: string; name: string }[]
  disabled?: boolean
  onChange: (id: string | null) => void
}) {
  const listId = useId()
  const [text, setText] = useState(people.find((p) => p.id === value)?.name ?? '')
  const unknown = text.trim() !== '' && value === null

  return (
    <label className="block">
      <span className={FIELD_LABEL}>{label}</span>
      <input
        list={listId}
        value={text}
        disabled={disabled}
        placeholder="Type a name"
        autoComplete="off"
        onChange={(e) => {
          const typed = e.target.value
          setText(typed)
          const match = people.find((p) => p.name.toLowerCase() === typed.trim().toLowerCase())
          onChange(match?.id ?? null)
        }}
        className={FIELD_INPUT}
      />
      <datalist id={listId}>
        {people.map((p) => (
          <option key={p.id} value={p.name} />
        ))}
      </datalist>
      {unknown && (
        <span className="mt-1 block text-[13px] text-muted-foreground">
          Pick a member who is marked present.
        </span>
      )}
    </label>
  )
}

function toDraft(m: Motion): MotionDraft {
  return {
    wording: m.wording ?? '',
    movedBy: m.moved_by,
    secondedBy: m.seconded_by,
    how: m.how,
    passing: m.passing,
    votesFor: m.votes_for?.toString() ?? '',
    votesAgainst: m.votes_against?.toString() ?? '',
    votesAbstain: m.votes_abstain ? m.votes_abstain.toString() : '',
    result: m.result,
  }
}

/** The note-taker's record of one motion, and the vote on it. */
export function MotionRecorder({
  eventId,
  itemId,
  motion,
  motions,
  secretByDefault,
  ended,
}: {
  eventId: string
  itemId: string
  motion: Motion
  motions: MeetingMotions
  /** a closed section's vote starts as a secret ballot */
  secretByDefault: boolean
  /** the meeting is adjourned: no new vote in the app */
  ended: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [draft, setDraft] = useState<MotionDraft>(() => toDraft(motion))
  const [secret, setSecret] = useState(secretByDefault)
  const [dirty, setDirty] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  useLiveRefresh(motion.vote_open)

  // The vote was taken in the app: its count is the poll's.
  const voted = motion.how === 'app' && !motion.vote_open && motion.votes_for !== null
  const locked = motion.vote_open
  const how: MotionHow = voted ? 'app' : draft.how
  const suggested = draft.how === 'counted' ? countedResult(draft) : null

  function patch(change: Partial<MotionDraft>) {
    setDraft((d) => ({ ...d, ...change }))
    setDirty(true)
    setSaved(false)
  }

  function run(action: () => Promise<Result>, after?: () => void) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not save. Please try again.')
        return
      }
      after?.()
      router.refresh()
    })
  }

  const number = (text: string) => (text.trim() === '' ? null : Number(text))
  const record = () =>
    saveMotion({
      eventId,
      itemId,
      wording: draft.wording.trim() || null,
      movedBy: draft.movedBy,
      secondedBy: draft.secondedBy,
      how: draft.how === 'counted' ? 'counted' : 'voice',
      passing: draft.passing,
      votesFor: draft.how === 'counted' ? number(draft.votesFor) : null,
      votesAgainst: draft.how === 'counted' ? number(draft.votesAgainst) : null,
      votesAbstain: draft.how === 'counted' ? number(draft.votesAbstain) : null,
      result: draft.how === 'counted' && suggested ? suggested : draft.result,
    })

  function save() {
    const problem = motionProblem(draft)
    if (problem) {
      setError(problem)
      return
    }
    run(record, () => {
      setDirty(false)
      setSaved(true)
    })
  }

  /** Opening the vote first saves the wording and the mover, so the ballot shows them. */
  function open() {
    const problem = motionProblem({ ...draft, how: 'voice' })
    if (problem) {
      setError(problem)
      return
    }
    run(
      async () => {
        const kept = await saveMotion({
          eventId,
          itemId,
          wording: draft.wording.trim() || null,
          movedBy: draft.movedBy,
          secondedBy: draft.secondedBy,
          how: 'voice',
          passing: draft.passing,
          result: null,
        })
        if (!kept.success) return kept
        return openMotionVote({ eventId, itemId, secret, passing: draft.passing })
      },
      () => setDirty(false)
    )
  }

  return (
    <div className="rounded-xl border border-border bg-background p-4 space-y-3">
      <label className="block">
        <span className={FIELD_LABEL}>The motion, as put to the meeting</span>
        <textarea
          value={draft.wording}
          disabled={locked}
          maxLength={MAX_MOTION_WORDING}
          rows={2}
          placeholder={`For example: That the chapter ${motion.title.charAt(0).toLowerCase()}${motion.title.slice(1)}`}
          onChange={(e) => patch({ wording: e.target.value })}
          className={`${FIELD_INPUT} h-auto py-2`}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <PersonPicker
          label="Moved by"
          value={draft.movedBy}
          people={motions.present}
          disabled={locked}
          onChange={(id) => patch({ movedBy: id })}
        />
        <PersonPicker
          label="Seconded by"
          value={draft.secondedBy}
          people={motions.present}
          disabled={locked}
          onChange={(id) => patch({ secondedBy: id })}
        />
      </div>

      {motion.vote_open ? (
        <div className="rounded-xl border border-brand/30 bg-brand/5 p-3.5 space-y-3">
          <p className="text-sm font-semibold text-foreground">
            Voting is open{motion.secret ? ' (secret ballot)' : ''}: {motion.ballots ?? 0} of{' '}
            {motion.in_the_room ?? 0} in the room have voted
          </p>
          <VoteButtons
            eventId={eventId}
            itemId={itemId}
            motion={motion}
            inTheRoom={motions.in_the_room}
          />
          <div className="flex flex-wrap gap-2 border-t border-brand/20 pt-3">
            <button
              type="button"
              disabled={isPending}
              onClick={() => run(() => closeMotionVote({ eventId, itemId }))}
              className={`${PILL} ${PILL_BRAND} ${SMALL} disabled:opacity-60`}
            >
              Close the vote and count
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                if (window.confirm('Call off this vote? The ballots already cast are discarded.')) {
                  run(() => cancelMotionVote({ eventId, itemId }))
                }
              }}
              className={`${PILL} ${PILL_QUIET} ${SMALL} disabled:opacity-60`}
            >
              Call off the vote
            </button>
          </div>
        </div>
      ) : voted ? (
        <div className="rounded-xl bg-muted/60 px-3.5 py-3">
          <p className="text-sm font-semibold text-foreground">
            {motion.result ? RESULT_LABELS[motion.result] : 'Counted'}: {countLine(motion)}
          </p>
          <p className="text-[13px] text-muted-foreground">
            Voted in the app{motion.secret ? ' by secret ballot' : ''}.{' '}
            {PASSING_LABELS[motion.passing]} of those voting was needed.
          </p>
        </div>
      ) : (
        <>
          <fieldset>
            <legend className={FIELD_LABEL}>How the vote is taken</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {(Object.keys(HOW_LABELS) as MotionHow[])
                .filter((h) => h !== 'app' || !ended)
                .map((h) => (
                  <label
                    key={h}
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                      how === h
                        ? 'border-brand bg-brand/5 text-foreground'
                        : 'border-border text-muted-foreground hover:bg-accent'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`how-${itemId}`}
                      checked={how === h}
                      onChange={() => patch({ how: h })}
                      className="sr-only"
                    />
                    {HOW_LABELS[h]}
                  </label>
                ))}
            </div>
          </fieldset>

          {how !== 'voice' && (
            <label className="block max-w-[220px]">
              <span className={FIELD_LABEL}>Needed to pass</span>
              <select
                value={draft.passing}
                onChange={(e) => patch({ passing: e.target.value as MotionPassing })}
                className={FIELD_INPUT}
              >
                {(Object.keys(PASSING_LABELS) as MotionPassing[]).map((p) => (
                  <option key={p} value={p}>
                    {PASSING_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>
          )}

          {how === 'counted' && (
            <div>
              <div className="grid max-w-[420px] grid-cols-3 gap-3">
                {(
                  [
                    ['For', 'votesFor'],
                    ['Against', 'votesAgainst'],
                    ['Abstained', 'votesAbstain'],
                  ] as const
                ).map(([label, key]) => (
                  <label key={key} className="block">
                    <span className={FIELD_LABEL}>{label}</span>
                    <input
                      inputMode="numeric"
                      value={draft[key]}
                      maxLength={5}
                      onChange={(e) => patch({ [key]: e.target.value.replace(/\D/g, '') })}
                      className={`${FIELD_INPUT} tabular-nums`}
                    />
                  </label>
                ))}
              </div>
              {suggested && (
                <p className="mt-2 text-sm font-semibold text-foreground">
                  {RESULT_LABELS[suggested]}
                  <span className="font-normal text-muted-foreground">
                    {' '}
                    ({PASSING_LABELS[draft.passing].toLowerCase()} of those voting is needed;
                    abstentions do not count)
                  </span>
                </p>
              )}
            </div>
          )}

          {how === 'voice' && (
            <label className="block max-w-[220px]">
              <span className={FIELD_LABEL}>Result</span>
              <select
                value={draft.result ?? ''}
                onChange={(e) => patch({ result: (e.target.value || null) as MotionResult | null })}
                className={FIELD_INPUT}
              >
                <option value="">Not decided yet</option>
                {(Object.keys(RESULT_LABELS) as MotionResult[]).map((r) => (
                  <option key={r} value={r}>
                    {RESULT_LABELS[r]}
                  </option>
                ))}
              </select>
            </label>
          )}

          {how === 'app' && (
            <div className="space-y-3">
              <label className="flex items-start gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={secret}
                  onChange={(e) => setSecret(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--brand)]"
                />
                <span>
                  <span className="font-semibold">Secret ballot</span>
                  <span className="block text-[13px] text-muted-foreground">
                    Only the totals are shown. Without it, members can see who voted which way once
                    the vote closes.
                  </span>
                </span>
              </label>
              <p className="text-[13px] text-muted-foreground">
                Members marked present who have not left vote on their own phone, once each. You
                close the vote and the count is recorded here.
              </p>
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}

      {!motion.vote_open && (
        <div className="flex flex-wrap items-center gap-3">
          {how === 'app' && !voted ? (
            <button
              type="button"
              disabled={isPending}
              onClick={open}
              className={`${PILL} ${PILL_BRAND} ${SMALL} disabled:opacity-60`}
            >
              {isPending ? 'Opening…' : 'Open the vote'}
            </button>
          ) : (
            <button
              type="button"
              disabled={isPending || !dirty}
              onClick={save}
              className={`${PILL} ${PILL_BRAND} ${SMALL} disabled:opacity-50`}
            >
              {isPending ? 'Saving…' : 'Save motion'}
            </button>
          )}
          {saved && !dirty && (
            <span role="status" className="text-[13px] font-semibold text-success">
              Saved
            </span>
          )}
          {dirty && how !== 'app' && (
            <span className="text-[13px] text-muted-foreground">Not saved yet</span>
          )}
        </div>
      )}
    </div>
  )
}

/** A motion as it reads in the minutes. */
export function MotionLine({ motion }: { motion: Motion }) {
  const sentence = motionSentence(motion)
  return (
    <span>
      {motion.wording?.trim() && <span>&ldquo;{motion.wording.trim()}&rdquo; </span>}
      {sentence}
    </span>
  )
}
