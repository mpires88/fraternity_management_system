'use client'

import { Archive, ArchiveRestore, Pencil } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  archiveSubgroup,
  renameSubgroup,
  restoreSubgroup,
  setSubgroupMemberVoting,
  setSubgroupPositions,
} from '@/actions/subgroups/manage-subgroup.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { ERROR_BANNER } from './subgroup-labels'

/** Rename, for admins. The web address stays the same. */
export function RenameSubgroupButton({ subgroupId, name }: { subgroupId: string; name: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(name)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await renameSubgroup({ subgroupId, name: draft })
      if (!result.success) {
        setError(result.error ?? 'Could not rename it. Please try again.')
        return
      }
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDraft(name)
          setError('')
          setOpen(true)
        }}
        className={`${PILL} ${PILL_QUIET} gap-1.5 px-4 py-2`}
      >
        <Pencil size={14} />
        Rename
      </button>
      {open && (
        <FormDialog
          title="Rename subgroup"
          description="Its members, history and web address stay the same."
          onClose={() => setOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="rename-subgroup"
                disabled={isPending || !draft.trim() || draft.trim() === name}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          <form id="rename-subgroup" onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div role="alert" className={ERROR_BANNER}>
                {error}
              </div>
            )}
            <div>
              <label htmlFor="sg-rename" className={FIELD_LABEL}>
                Name
              </label>
              <input
                id="sg-rename"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={80}
                required
                className={FIELD_INPUT}
              />
            </div>
          </form>
        </FormDialog>
      )}
    </>
  )
}

/** Archive, for admins. Nothing is deleted; it can be brought back. */
export function ArchiveSubgroupButton({ subgroupId, name }: { subgroupId: string; name: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function handleArchive() {
    setError('')
    startTransition(async () => {
      const result = await archiveSubgroup({ subgroupId })
      if (!result.success) {
        setError(result.error ?? 'Could not archive it. Please try again.')
        return
      }
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_QUIET} gap-1.5 px-4 py-2`}
      >
        <Archive size={14} />
        Archive
      </button>
      {open && (
        <FormDialog
          title={`Archive ${name}?`}
          description="It leaves the list and can no longer be chosen for anything new. Its members and history are kept, and its name stays reserved, so you can bring it back later."
          onClose={() => setOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={`${PILL} ${PILL_QUIET} px-4 py-2`}
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={handleArchive}
                disabled={isPending}
                className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
              >
                {isPending ? 'Archiving…' : 'Archive'}
              </button>
            </>
          }
        >
          {error && (
            <div role="alert" className={ERROR_BANNER}>
              {error}
            </div>
          )}
        </FormDialog>
      )}
    </>
  )
}

/** Bring an archived subgroup back, for admins. */
export function RestoreSubgroupButton({
  subgroupId,
  name,
  quiet = false,
}: {
  subgroupId: string
  name: string
  quiet?: boolean
}) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function handleRestore() {
    setError('')
    startTransition(async () => {
      const result = await restoreSubgroup({ subgroupId })
      if (!result.success) {
        setError(result.error ?? 'Could not bring it back. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleRestore}
        disabled={isPending}
        aria-label={`Bring back ${name}`}
        className={`${PILL} ${quiet ? PILL_QUIET : PILL_BRAND} gap-1.5 px-4 py-2 disabled:opacity-50`}
      >
        <ArchiveRestore size={14} />
        {isPending ? 'Bringing back…' : 'Bring back'}
      </button>
      {error && (
        <span role="alert" className="text-[13px] text-destructive">
          {error}
        </span>
      )}
    </span>
  )
}

/** Voting or non-voting, for someone added by hand to a board. Saves on click. */
export function VotingToggle({
  membershipId,
  fullName,
  isVoting,
}: {
  membershipId: string
  fullName: string
  isVoting: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function set(next: boolean) {
    if (next === isVoting) return
    startTransition(async () => {
      const result = await setSubgroupMemberVoting({ membershipId, is_voting: next })
      if (!result.success) {
        alert(result.error ?? 'Could not save. Please try again.')
        return
      }
      router.refresh()
    })
  }

  return (
    <fieldset
      disabled={isPending}
      className="flex shrink-0 rounded-full border border-border p-0.5 text-xs font-semibold"
    >
      <legend className="sr-only">Does {fullName} vote?</legend>
      {[
        { value: true, label: 'Voting' },
        { value: false, label: 'Non-voting' },
      ].map((option) => (
        <button
          type="button"
          key={option.label}
          onClick={() => set(option.value)}
          aria-pressed={option.value === isVoting}
          className={`rounded-full px-2.5 py-1 transition-colors ${
            option.value === isVoting
              ? 'bg-brand/10 text-brand'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

/** Which offices sit on the subgroup: whoever holds one is a member. One Save. */
export function SeatedOfficesCard({
  subgroupId,
  positions,
  seatedIds,
  board,
}: {
  subgroupId: string
  positions: { id: string; title: string }[]
  seatedIds: string[]
  board: boolean
}) {
  const router = useRouter()
  const [picked, setPicked] = useState<string[]>(seatedIds)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const dirty = picked.length !== seatedIds.length || picked.some((id) => !seatedIds.includes(id))

  function toggle(id: string) {
    setMessage(null)
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }

  function save() {
    setMessage(null)
    startTransition(async () => {
      const result = await setSubgroupPositions({ subgroupId, positionIds: picked })
      if (!result.success) {
        setMessage({ ok: false, text: result.error ?? 'Could not save. Please try again.' })
        return
      }
      setMessage({ ok: true, text: 'Saved' })
      router.refresh()
    })
  }

  return (
    <section className="rounded-2xl border border-border bg-card px-5 py-4">
      <h2 className="text-base font-semibold tracking-tight text-foreground">Members by office</h2>
      <p className="mt-0.5 mb-3 text-[13px] text-muted-foreground">
        Whoever holds a ticked office is a member{board ? ' and votes' : ''}. It follows the office
        at turnover.
      </p>
      {positions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          This group has no positions yet. Add them in Settings.
        </p>
      ) : (
        <>
          <ul className="space-y-1.5">
            {positions.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={picked.includes(p.id)}
                    onChange={() => toggle(p.id)}
                    disabled={isPending}
                    className="h-4 w-4 rounded border-border accent-[var(--brand)]"
                  />
                  {p.title}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={isPending || !dirty}
              className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
            >
              {isPending ? 'Saving…' : 'Save'}
            </button>
            {message && (
              <p
                role={message.ok ? 'status' : 'alert'}
                className={`text-[13px] font-semibold ${message.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'}`}
              >
                {message.text}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
