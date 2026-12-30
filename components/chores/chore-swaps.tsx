'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import {
  answerChoreSwap,
  cancelChoreSwap,
  decideChoreSwap,
  getChoreSwapOptions,
  requestChoreSwap,
} from '@/actions/chores.action'
import {
  C_CARD,
  C_ERROR,
  C_INPUT,
  C_LABEL,
  C_PRIMARY,
  C_QUIET,
  C_SUB,
  when,
} from '@/components/chores/chore-bits'
import { FormDialog } from '@/components/ui/form-dialog'
import { useOrg } from '@/lib/context/org-context'
import {
  type ChoreSwap,
  type ChoreTurn,
  type SwapMode,
  type SwapOption,
  swapRuleText,
} from '@/lib/utils/chores'

type Result = { success: boolean; error?: string }

function useRun() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  function run(action: () => Promise<Result>, after?: () => void) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) setError(result.error ?? 'That did not go through. Please try again.')
      else after?.()
      router.refresh()
    })
  }
  return { error, isPending, run }
}

/** Swaps the reader asked for or was asked about. */
export function MySwaps({ swaps, mode }: { swaps: ChoreSwap[]; mode: SwapMode }) {
  const { chapterTimeZone: zone } = useOrg()
  const { error, isPending, run } = useRun()
  const mine = swaps.filter((s) => s.role !== 'manager')
  if (mine.length === 0) return null
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-foreground">Swaps</p>
      <ul className={`${C_CARD} divide-y divide-border`}>
        {mine.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
            <div className="min-w-0 flex-1 basis-56">
              {s.role === 'to' ? (
                <>
                  <p className="text-sm font-semibold text-foreground">
                    {s.from_name} asks to swap {s.chore_name}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    You would take {when(s.from_due, zone)}. {s.from_name} would take yours,{' '}
                    {when(s.to_due, zone)}.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-foreground">
                    You asked {s.to_name} to swap {s.chore_name}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    Your {when(s.from_due, zone)} for {when(s.to_due, zone)}. Until it goes through,
                    your turn is still yours.
                  </p>
                </>
              )}
              {s.note && <p className="mt-0.5 text-[13px] text-foreground">“{s.note}”</p>}
              <p className="mt-0.5 text-[13px] text-muted-foreground">
                {s.status === 'accepted'
                  ? s.can_decide
                    ? 'Both of you agreed. Waiting for another house manager.'
                    : 'Both of you agreed. Waiting for a house manager.'
                  : s.role === 'to'
                    ? mode === 'ask'
                      ? 'If you accept, it goes to a house manager.'
                      : 'It switches as soon as you accept.'
                    : `Waiting for ${s.to_name}.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {s.role === 'to' && s.status === 'asked' && (
                <>
                  <button
                    type="button"
                    className={C_PRIMARY}
                    disabled={isPending}
                    onClick={() => run(() => answerChoreSwap({ swap_id: s.id, yes: true }))}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className={C_QUIET}
                    disabled={isPending}
                    onClick={() => run(() => answerChoreSwap({ swap_id: s.id, yes: false }))}
                  >
                    Decline
                  </button>
                </>
              )}
              {s.role === 'from' && (
                <button
                  type="button"
                  className={C_QUIET}
                  disabled={isPending}
                  onClick={() => run(() => cancelChoreSwap({ swap_id: s.id }))}
                >
                  Take back
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <div role="alert" className={`${C_ERROR} mt-2`}>
          {error}
        </div>
      )}
    </div>
  )
}

/** For a house manager: swaps both brothers agreed to, waiting for a yes. */
export function SwapsToDecide({ swaps }: { swaps: ChoreSwap[] }) {
  const { chapterTimeZone: zone } = useOrg()
  const { error, isPending, run } = useRun()
  // Phase 29.7: a swap the manager is part of is another manager's to decide.
  const waiting = swaps.filter((s) => s.can_decide && s.role === 'manager')
  if (waiting.length === 0) return null
  return (
    <div className={`${C_CARD} p-5`}>
      <p className="text-[13px] font-semibold text-foreground">Swaps waiting on you</p>
      <ul className="mt-2 divide-y divide-border">
        {waiting.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-sm text-foreground">
                {s.from_name} ↔ {s.to_name} · {s.chore_name}
              </p>
              <p className="text-[13px] text-muted-foreground">
                {s.from_name}: {when(s.from_due, zone)} · {s.to_name}: {when(s.to_due, zone)}. Both
                agreed.
              </p>
              {s.note && <p className="mt-0.5 text-[13px] text-foreground">“{s.note}”</p>}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                className={C_PRIMARY}
                disabled={isPending}
                onClick={() => run(() => decideChoreSwap({ swap_id: s.id, yes: true }))}
              >
                OK the swap
              </button>
              <button
                type="button"
                className={C_QUIET}
                disabled={isPending}
                onClick={() => run(() => decideChoreSwap({ swap_id: s.id, yes: false }))}
              >
                No
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <div role="alert" className={`${C_ERROR} mt-2`}>
          {error}
        </div>
      )}
    </div>
  )
}

/** Pick whose turn to trade mine for. */
export function SwapDialog({
  turn,
  mode,
  onClose,
}: {
  turn: ChoreTurn
  mode: SwapMode
  onClose: () => void
}) {
  const { chapterTimeZone: zone } = useOrg()
  const { error, isPending, run } = useRun()
  const [options, setOptions] = useState<SwapOption[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [pick, setPick] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    let live = true
    getChoreSwapOptions({ turn_id: turn.id }).then((result) => {
      if (!live) return
      if (result.success && result.data) setOptions(result.data)
      else setLoadError(true)
    })
    return () => {
      live = false
    }
  }, [turn.id])

  return (
    <FormDialog
      title="Swap this turn"
      description={`You are giving up ${turn.chore_name}, ${when(turn.due_at, zone)}.`}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className={C_QUIET} onClick={onClose} disabled={isPending}>
            Cancel
          </button>
          <button
            type="button"
            className={C_PRIMARY}
            disabled={isPending || !pick}
            onClick={() =>
              run(
                () =>
                  requestChoreSwap({
                    my_turn_id: turn.id,
                    their_turn_id: pick,
                    note: note.trim() || null,
                  }),
                onClose
              )
            }
          >
            {isPending ? 'Sending…' : mode === 'ask' ? 'Ask to swap' : 'Offer the swap'}
          </button>
        </>
      }
    >
      {loadError ? (
        <div role="alert" className={C_ERROR}>
          The list could not be loaded. Close this and try again.
        </div>
      ) : options == null ? (
        <p className={C_SUB}>Loading…</p>
      ) : options.length === 0 ? (
        <p className="text-sm text-foreground">
          Nobody else has a coming turn of {turn.chore_name} to trade with.
        </p>
      ) : (
        <>
          <fieldset>
            <legend className={C_LABEL}>Trade with</legend>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-border p-2.5">
              {options.map((o) => (
                <label key={o.turn_id} className="flex cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="radio"
                    name="swap-with"
                    className="mt-1"
                    checked={pick === o.turn_id}
                    onChange={() => setPick(o.turn_id)}
                  />
                  <span>
                    <span className="font-medium text-foreground">{o.full_name}</span>
                    <span className="block text-[13px] text-muted-foreground">
                      Has {turn.chore_name} · {when(o.due_at, zone)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="swap-note" className={C_LABEL}>
              Note (optional)
            </label>
            <input
              id="swap-note"
              className={C_INPUT}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <p className={C_SUB}>{swapRuleText(mode)} Until then your turn is still yours.</p>
        </>
      )}
      {error && (
        <div role="alert" className={C_ERROR}>
          {error}
        </div>
      )}
    </FormDialog>
  )
}
