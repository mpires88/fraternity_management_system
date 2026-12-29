'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { claimChore, giveBackChore, markPickupDone } from '@/actions/chores.action'
import {
  C_CARD,
  C_ERROR,
  C_INPUT,
  C_PRIMARY,
  C_QUIET,
  C_SUB,
  when,
} from '@/components/chores/chore-bits'
import { ChoreCamera } from '@/components/chores/chore-camera'
import { useOrg } from '@/lib/context/org-context'
import {
  type ChoreSettings,
  claimTimeText,
  type Grab,
  photoFolder,
  rewardLine,
} from '@/lib/utils/chores'

const PILL =
  'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold'

/** Missed chores anyone in the group can take, and the reader's own pick-ups. */
export function UpForGrabs({ grabs, settings }: { grabs: Grab[]; settings: ChoreSettings }) {
  const [openId, setOpenId] = useState<string | null>(null)
  if (grabs.length === 0) return null
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-foreground">Up for grabs</p>
      <ul className={`${C_CARD} divide-y divide-border`}>
        {grabs.map((g) => (
          <GrabRow
            key={g.turn_id}
            grab={g}
            settings={settings}
            open={openId === g.turn_id}
            onToggle={() => setOpenId(openId === g.turn_id ? null : g.turn_id)}
          />
        ))}
      </ul>
    </div>
  )
}

function GrabRow({
  grab,
  settings,
  open,
  onToggle,
}: {
  grab: Grab
  settings: ChoreSettings
  open: boolean
  onToggle: () => void
}) {
  const router = useRouter()
  const { chapterTimeZone: zone, group } = useOrg()
  const [camera, setCamera] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const reward = rewardLine(grab, settings.consequence)
  const time = claimTimeText(settings.claim_minutes)

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (!result.success) setError(result.error ?? 'That did not go through. Please try again.')
      // refresh either way: a refusal usually means someone else got there first
      router.refresh()
    })
  }

  const pill =
    grab.state === 'mine' ? (
      <span className={`${PILL} bg-brand/10 text-brand`}>Yours</span>
    ) : grab.state === 'waiting' ? (
      <span className={`${PILL} bg-warning/15 text-foreground`}>Waiting for a check</span>
    ) : grab.state === 'done' ? (
      <span className={`${PILL} bg-success/15 text-success`}>Picked up</span>
    ) : grab.state === 'taken' ? (
      <span className={`${PILL} bg-muted text-muted-foreground`}>Taken</span>
    ) : grab.state === 'barred' ? (
      <span className={`${PILL} bg-muted text-muted-foreground`}>Not for you</span>
    ) : reward ? (
      <span className={`${PILL} bg-brand/10 text-brand`}>Earn {reward}</span>
    ) : (
      <span className={`${PILL} bg-muted text-muted-foreground`}>Open</span>
    )

  const line =
    grab.state === 'mine' && grab.expires_at
      ? `Yours until ${when(grab.expires_at, zone)}`
      : grab.state === 'done' || grab.state === 'waiting'
        ? 'You picked this one up'
        : `${grab.missed_at ? `Missed ${when(grab.missed_at, zone)} · ` : ''}closes for good ${when(grab.closes_at, zone)}`

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-accent/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">{grab.chore_name}</span>
          <span className="block text-[13px] text-muted-foreground">{line}</span>
        </span>
        {pill}
      </button>

      {open && (
        <div className="space-y-4 border-t border-border bg-muted/30 px-5 py-4">
          {grab.checklist.length > 0 && (
            <div>
              <p className="text-[13px] font-semibold text-foreground">What done looks like</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm text-foreground">
                {grab.checklist.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {grab.state === 'open' && (
            <>
              <p className={C_SUB}>
                Once you take it you have {time} to finish.{' '}
                {reward ? `Finishing earns ${reward} on your term tally. ` : ''}
                Nobody else can take it during that time. If you do not finish, it goes back to the
                group and you cannot take this one again.
                {grab.requires_photo ? ' It needs a photo taken in the app.' : ''}
                {grab.needs_check ? ' A house manager checks it before it counts.' : ''}
              </p>
              <button
                type="button"
                className={C_PRIMARY}
                disabled={isPending}
                onClick={() => run(() => claimChore({ turn_id: grab.turn_id }))}
              >
                {isPending ? 'Saving…' : 'I will do it'}
              </button>
            </>
          )}

          {grab.state === 'mine' && grab.pickup_id && (
            <>
              <div className="rounded-xl border border-brand/30 bg-brand/5 px-4 py-3 text-sm text-foreground">
                <p className="font-semibold">
                  It is yours until{' '}
                  {grab.expires_at ? when(grab.expires_at, zone) : 'the time is up'}
                </p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  Mark it done by then. If you do not, it goes back to the group for someone else to
                  take.
                </p>
              </div>
              {
                <div className="space-y-2">
                  <label htmlFor={`grab-note-${grab.turn_id}`} className="sr-only">
                    Note for the house manager (optional)
                  </label>
                  <input
                    id={`grab-note-${grab.turn_id}`}
                    className={C_INPUT}
                    placeholder="Add a note (optional)"
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={C_PRIMARY}
                      disabled={isPending}
                      onClick={() =>
                        grab.requires_photo
                          ? setCamera(true)
                          : run(() =>
                              markPickupDone({
                                pickup_id: grab.pickup_id as string,
                                note: note.trim() || null,
                                photo_path: null,
                              })
                            )
                      }
                    >
                      {isPending ? 'Saving…' : grab.requires_photo ? 'Take the photo' : 'Mark done'}
                    </button>
                    <button
                      type="button"
                      className={C_QUIET}
                      disabled={isPending}
                      onClick={() =>
                        run(() => giveBackChore({ pickup_id: grab.pickup_id as string }))
                      }
                    >
                      Give it back
                    </button>
                  </div>
                  <p className={C_SUB}>If you give it back you cannot take this one again.</p>
                </div>
              }
              {camera && (
                <ChoreCamera
                  choreName={grab.chore_name}
                  folder={photoFolder(group.id, 'pickup', grab.pickup_id)}
                  onClose={() => setCamera(false)}
                  onSent={(path) => {
                    setCamera(false)
                    run(() =>
                      markPickupDone({
                        pickup_id: grab.pickup_id as string,
                        note: note.trim() || null,
                        photo_path: path,
                      })
                    )
                  }}
                />
              )}
            </>
          )}

          {grab.state === 'taken' && (
            <p className="text-sm text-foreground">
              Someone has taken it
              {grab.expires_at ? ` and has until ${when(grab.expires_at, zone)}` : ''}. If they do
              not finish, it opens again.
            </p>
          )}
          {grab.state === 'barred' && (
            <p className="text-sm text-foreground">
              You took this one before and did not finish it, so you cannot take it again. Someone
              else still can.
            </p>
          )}
          {grab.state === 'waiting' && (
            <p className="text-sm text-foreground">
              Waiting for a house manager to check it.
              {reward ? ` ${reward} goes on your tally once they have.` : ''}
            </p>
          )}
          {grab.state === 'done' && (
            <p className="text-sm text-foreground">
              Done.{reward ? ` ${reward} is on your term tally.` : ''}
            </p>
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
