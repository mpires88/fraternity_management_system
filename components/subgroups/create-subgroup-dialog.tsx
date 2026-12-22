'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { createSubgroup, restoreSubgroup } from '@/actions/subgroups/manage-subgroup.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { SUBGROUP_TYPE_LABELS } from '@/lib/constants/labels'
import { ERROR_BANNER, MEMBERSHIP_HELP, MEMBERSHIP_LABELS } from './subgroup-labels'

const SUBGROUP_TYPES = Object.entries(SUBGROUP_TYPE_LABELS)
  // Family lines are not made by hand; the executive board is made at setup.
  .filter(([key]) => key !== 'family_line' && key !== 'exec_board')
  .map(([value, label]) => ({ value, label }))

const MEMBERSHIP_TYPES = ['appointed', 'elected', 'open', 'invite_only']

export function CreateSubgroupButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_BRAND} gap-1.5 px-4 py-2 text-sm`}
      >
        <Plus size={16} />
        New subgroup
      </button>
      {open && <CreateSubgroupDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function CreateSubgroupDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [type, setType] = useState('committee')
  const [membership, setMembership] = useState('appointed')
  const [isPrivate, setIsPrivate] = useState(false)
  // Subgroups are never duplicated: an archived one with this name comes back instead.
  const [archived, setArchived] = useState<{ subgroupId: string; name: string } | null>(null)

  function bringBack() {
    if (!archived) return
    setError('')
    startTransition(async () => {
      const result = await restoreSubgroup({ subgroupId: archived.subgroupId })
      if (!result.success) {
        setError(result.error ?? 'Could not bring it back. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await createSubgroup({
        name,
        subgroup_type: type,
        membership_type: membership,
        is_private: isPrivate,
      })
      if (!result.success) {
        setError(result.error ?? 'Could not create the subgroup. Please try again.')
        return
      }
      if (result.data?.status === 'archived_match') {
        setArchived({ subgroupId: result.data.subgroupId, name: result.data.name })
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      title="New subgroup"
      description="A smaller team inside this group. You add its members after creating it."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
            Cancel
          </button>
          {archived ? (
            <button
              type="button"
              onClick={bringBack}
              disabled={isPending}
              className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
            >
              {isPending ? 'Bringing back…' : `Bring back ${archived.name}`}
            </button>
          ) : (
            <button
              type="submit"
              form="create-subgroup"
              disabled={isPending || !name.trim()}
              className={`${PILL} ${PILL_BRAND} px-4 py-2 disabled:opacity-50`}
            >
              {isPending ? 'Creating…' : 'Create subgroup'}
            </button>
          )}
        </>
      }
    >
      <form id="create-subgroup" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className={ERROR_BANNER}>
            {error}
          </div>
        )}
        {archived && (
          <div
            role="status"
            className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-foreground"
          >
            <span className="font-semibold">{archived.name} already exists and is archived.</span> A
            name is used once, so it is not created again. Bring it back with its members and
            history, or choose another name.
          </div>
        )}
        <div>
          <label htmlFor="sg-name" className={FIELD_LABEL}>
            Name
          </label>
          <input
            id="sg-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setArchived(null)
            }}
            maxLength={80}
            required
            placeholder="Social Committee"
            className={FIELD_INPUT}
          />
        </div>

        <div>
          <label htmlFor="sg-type" className={FIELD_LABEL}>
            What kind is it?
          </label>
          <select
            id="sg-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={FIELD_INPUT}
          >
            {SUBGROUP_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className={FIELD_LABEL}>How do people get in?</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MEMBERSHIP_TYPES.map((m) => (
              <label
                key={m}
                className={`cursor-pointer rounded-xl border px-3.5 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                  membership === m ? 'border-brand bg-brand/5' : 'border-border hover:bg-accent'
                }`}
              >
                <input
                  type="radio"
                  name="membership_type"
                  value={m}
                  checked={membership === m}
                  onChange={() => setMembership(m)}
                  className="sr-only"
                />
                <span className="block text-sm font-semibold text-foreground">
                  {MEMBERSHIP_LABELS[m]}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {MEMBERSHIP_HELP[m]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border px-3.5 py-3">
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border accent-[var(--brand)]"
          />
          <span>
            <span className="block text-sm font-semibold text-foreground">Keep it private</span>
            <span className="block text-xs text-muted-foreground">
              Only its own members can see that it exists.
            </span>
          </span>
        </label>
      </form>
    </FormDialog>
  )
}
