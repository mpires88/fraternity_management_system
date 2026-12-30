'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { markChoreDone, undoChoreDone } from '@/actions/chores.action'
import {
  C_CARD,
  C_ERROR,
  C_H2,
  C_INPUT,
  C_PRIMARY,
  C_QUIET,
  C_SUB,
  dueText,
  TurnPill,
  when,
} from '@/components/chores/chore-bits'
import { ChoreCamera } from '@/components/chores/chore-camera'
import { ChorePhoto } from '@/components/chores/chore-photo'
import { MySwaps, SwapDialog } from '@/components/chores/chore-swaps'
import { UpForGrabs } from '@/components/chores/up-for-grabs'
import { useOrg } from '@/lib/context/org-context'
import {
  type ChoreSettings,
  type ChoreSwap,
  type ChoreTurn,
  canMarkDone,
  canSwap,
  canUndo,
  type Grab,
  missLine,
  photoFolder,
  type TallyRow,
  tallyFootnote,
  tallyLine,
  turnView,
} from '@/lib/utils/chores'

/** A person's own chores: what is due, the rules for each, and their term so far. */
export function MyChores({
  turns,
  grabs,
  swaps,
  settings,
  tally,
}: {
  turns: ChoreTurn[]
  grabs: Grab[]
  swaps: ChoreSwap[]
  settings: ChoreSettings
  tally: TallyRow | null
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const now = new Date()
  const current = turns.filter((t) => !['done', 'missed'].includes(t.status))
  const past = turns.filter((t) => ['done', 'missed'].includes(t.status)).reverse()

  return (
    <section aria-labelledby="my-chores" className="space-y-4">
      <div>
        <h2 id="my-chores" className={C_H2}>
          Your chores
        </h2>
        <p className={C_SUB}>Only you and the house managers see your chores.</p>
      </div>

      {turns.length === 0 ? (
        <div className={`${C_CARD} px-5 py-8 text-center`}>
          <p className="text-sm text-muted-foreground">You have no chores coming up.</p>
        </div>
      ) : (
        current.length > 0 && (
          <ul className={`${C_CARD} divide-y divide-border`}>
            {current.map((t) => (
              <TurnRow
                key={t.id}
                turn={t}
                settings={settings}
                swapPending={swaps.some((x) => x.from_turn_id === t.id || x.to_turn_id === t.id)}
                open={openId === t.id}
                onToggle={() => setOpenId(openId === t.id ? null : t.id)}
                now={now}
              />
            ))}
          </ul>
        )
      )}

      <MySwaps swaps={swaps} mode={settings.swap_mode} />

      <UpForGrabs grabs={grabs} settings={settings} />

      {past.length > 0 && (
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-foreground">Earlier</p>
          <ul className={`${C_CARD} divide-y divide-border`}>
            {past.slice(0, 8).map((t) => (
              <TurnRow
                key={t.id}
                turn={t}
                settings={settings}
                swapPending={swaps.some((x) => x.from_turn_id === t.id || x.to_turn_id === t.id)}
                open={openId === t.id}
                onToggle={() => setOpenId(openId === t.id ? null : t.id)}
                now={now}
              />
            ))}
          </ul>
        </div>
      )}

      <div className={`${C_CARD} p-5`}>
        <p className="text-[13px] font-semibold text-foreground">This term</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          <Stat label="Turns done" value={String(tally?.done ?? 0)} />
          <Stat label="Missed" value={String(tally?.missed ?? 0)} />
          {(tally?.excused ?? 0) > 0 && <Stat label="Excused" value={String(tally?.excused)} />}
          {(tally?.picked_up ?? 0) > 0 && (
            <Stat label="Picked up" value={String(tally?.picked_up)} />
          )}
          {settings.consequence !== 'none' && (
            <Stat
              label="Running tally"
              value={tallyLine(tally ?? { cents: 0, tenths: 0 }, settings.consequence) ?? ''}
            />
          )}
        </dl>
        {tallyFootnote(settings.consequence) && (
          <p className={`${C_SUB} mt-3`}>{tallyFootnote(settings.consequence)}</p>
        )}
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  )
}

function TurnRow({
  turn,
  settings,
  swapPending,
  open,
  onToggle,
  now,
}: {
  turn: ChoreTurn
  settings: ChoreSettings
  swapPending: boolean
  open: boolean
  onToggle: () => void
  now: Date
}) {
  const router = useRouter()
  const { chapterTimeZone: zone, group } = useOrg()
  const [camera, setCamera] = useState(false)
  const [swapping, setSwapping] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const view = turnView(turn, now)
  const miss = missLine(turn, settings.consequence)

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        setError(result.error ?? 'That did not go through. Please try again.')
        return
      }
      setNote('')
      router.refresh()
    })
  }

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-accent/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">{turn.chore_name}</span>
          <span className="block text-[13px] text-muted-foreground">
            {view === 'sent_back' && turn.fix_by
              ? `Fix by ${when(turn.fix_by, zone)}`
              : dueText(turn, zone)}
            {turn.partners.length > 0 && ` · with ${turn.partners.join(', ')}`}
          </span>
        </span>
        <TurnPill view={view} />
      </button>

      {open && (
        <div className="space-y-4 border-t border-border bg-muted/30 px-5 py-4">
          {view === 'sent_back' && (
            <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground">
              <p className="font-semibold">
                {turn.sent_back_by_name ?? 'A house manager'} sent it back
              </p>
              <p className="mt-0.5">“{turn.sent_back_reason}”</p>
              {turn.fix_by && (
                <p className="mt-1 text-[13px] text-muted-foreground">
                  You have until {when(turn.fix_by, zone)}. Until then it is not a miss.
                </p>
              )}
            </div>
          )}
          {view === 'waiting' && (
            <p className="text-sm text-foreground">
              Sent{turn.done_at ? ` ${when(turn.done_at, zone)}` : ''}. Waiting for a house manager
              to check it.
            </p>
          )}
          {view === 'done' && (
            <p className="text-sm text-foreground">
              {turn.checked_by_name
                ? `Checked by ${turn.checked_by_name}.`
                : `Done${turn.done_at ? ` ${when(turn.done_at, zone)}` : ''}.`}
            </p>
          )}
          {view === 'missed' && (
            <p className="text-sm text-foreground">
              Missed{turn.missed_at ? ` ${when(turn.missed_at, zone)}` : ''}.
              {miss ? ` ${miss} goes on your term tally.` : ''}
            </p>
          )}
          {view === 'excused' && (
            <p className="text-sm text-foreground">
              Missed, and excused: “{turn.excuse_reason}”. Nothing goes on your tally.
            </p>
          )}

          {turn.checklist.length > 0 && (
            <div>
              <p className="text-[13px] font-semibold text-foreground">What done looks like</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-foreground">
                {turn.checklist.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <p className="text-[13px] font-semibold text-foreground">The rules for this chore</p>
            <ul className="mt-1.5 space-y-0.5 text-[13px] text-muted-foreground">
              {turn.opens_at && (
                <li>
                  Only between {when(turn.opens_at, zone)} and {when(turn.due_at, zone)}. After that
                  it is a miss.
                </li>
              )}
              <li>
                {turn.requires_photo
                  ? 'Photo required, taken in the app when you finish.'
                  : 'No photo needed.'}
              </li>
              <li>
                {turn.needs_check
                  ? 'A house manager checks it. It counts once they have looked.'
                  : 'It counts as soon as you mark it.'}
              </li>
              {miss && <li>If you miss it: {miss.charAt(0).toLowerCase() + miss.slice(1)}.</li>}
            </ul>
          </div>

          {view === 'locked' && turn.opens_at && (
            <p className={C_SUB}>You can mark it done from {when(turn.opens_at, zone)}.</p>
          )}

          {canMarkDone(turn, now) && (
            <div className="space-y-2">
              <label htmlFor={`note-${turn.id}`} className="sr-only">
                Note for the house manager (optional)
              </label>
              <input
                id={`note-${turn.id}`}
                className={C_INPUT}
                placeholder="Add a note (optional)"
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button
                type="button"
                className={C_PRIMARY}
                disabled={isPending}
                onClick={() =>
                  turn.requires_photo
                    ? setCamera(true)
                    : run(() =>
                        markChoreDone({
                          turn_id: turn.id,
                          note: note.trim() || null,
                          photo_path: null,
                        })
                      )
                }
              >
                {isPending
                  ? 'Saving…'
                  : turn.requires_photo
                    ? 'Take the photo'
                    : view === 'sent_back'
                      ? 'Mark done again'
                      : 'Mark done'}
              </button>
              {turn.requires_photo && (
                <p className={C_SUB}>The camera opens here. Sending the photo marks it done.</p>
              )}
            </div>
          )}
          {camera && (
            <ChoreCamera
              choreName={turn.chore_name}
              folder={photoFolder(group.id, 'turn', turn.id)}
              onClose={() => setCamera(false)}
              onSent={(path) => {
                setCamera(false)
                run(() =>
                  markChoreDone({ turn_id: turn.id, note: note.trim() || null, photo_path: path })
                )
              }}
            />
          )}
          {turn.photo_path && (view === 'waiting' || view === 'done') && (
            <ChorePhoto path={turn.photo_path} label={`Your photo of ${turn.chore_name}`} />
          )}
          {canSwap(turn, settings, now) &&
            (swapPending ? (
              <p className={C_SUB}>A swap is waiting on this turn. See Swaps below.</p>
            ) : (
              <button type="button" className={C_QUIET} onClick={() => setSwapping(true)}>
                Swap this turn
              </button>
            ))}
          {swapping && (
            <SwapDialog turn={turn} mode={settings.swap_mode} onClose={() => setSwapping(false)} />
          )}
          {canUndo(turn, now) && (
            <button
              type="button"
              className={C_QUIET}
              disabled={isPending}
              onClick={() => run(() => undoChoreDone({ turn_id: turn.id }))}
            >
              Undo
            </button>
          )}
          {error && (
            <div role="alert" className={C_ERROR}>
              {error}
            </div>
          )}
        </div>
      )}
    </li>
  )
}
