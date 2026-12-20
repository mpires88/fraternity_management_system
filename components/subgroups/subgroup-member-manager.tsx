'use client'

import { Search, UserMinus, UserPlus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { addSubgroupMember, removeSubgroupMember } from '@/actions/subgroups/manage-subgroup.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { MemberAvatar } from '@/components/shared/member-avatar'
import { FIELD_INPUT, FormDialog } from '@/components/ui/form-dialog'
import { ERROR_BANNER } from './subgroup-labels'

type RosterPerson = { person_id: string; full_name: string }

type SubgroupMember = {
  id: string
  person_id: string
  full_name: string
}

export function AddSubgroupMemberButton({
  subgroupId,
  roster,
  existingMemberIds,
}: {
  subgroupId: string
  roster: RosterPerson[]
  existingMemberIds: string[]
}) {
  const [open, setOpen] = useState(false)
  const available = roster.filter((r) => !existingMemberIds.includes(r.person_id))

  if (available.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_BRAND} gap-1.5`}
      >
        <UserPlus size={15} />
        Add a member
      </button>
      {open && (
        <AddMemberDialog
          subgroupId={subgroupId}
          available={available}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

function AddMemberDialog({
  subgroupId,
  available,
  onClose,
}: {
  subgroupId: string
  available: RosterPerson[]
  onClose: () => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const filtered = available.filter((p) => p.full_name.toLowerCase().includes(search.toLowerCase()))

  function handleAdd(personId: string) {
    setError('')
    startTransition(async () => {
      const result = await addSubgroupMember({ subgroupId, personId })
      if (!result.success) {
        setError(result.error ?? 'Could not add them. Please try again.')
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <FormDialog
      title="Add a member"
      description="Pick someone from the group's roster."
      onClose={onClose}
      footer={
        <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET} px-4 py-2`}>
          Cancel
        </button>
      }
    >
      {error && (
        <div role="alert" className={ERROR_BANNER}>
          {error}
        </div>
      )}
      <div className="relative">
        <Search
          size={15}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name"
          aria-label="Search the roster by name"
          className={`${FIELD_INPUT} pl-10`}
        />
      </div>
      <div className="-mx-2 max-h-72 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">
            Nobody matches that name.
          </p>
        ) : (
          filtered.map((p) => (
            <button
              type="button"
              key={p.person_id}
              onClick={() => handleAdd(p.person_id)}
              disabled={isPending}
              className="group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-accent disabled:opacity-50 transition-colors"
            >
              <MemberAvatar fullName={p.full_name} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {p.full_name}
              </span>
              <span className="text-[13px] font-semibold text-brand opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
                Add
              </span>
            </button>
          ))
        )}
      </div>
    </FormDialog>
  )
}

export function RemoveSubgroupMemberButton({
  member,
  subgroupName,
}: {
  member: SubgroupMember
  subgroupName: string
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function handleRemove() {
    if (!confirm(`Remove ${member.full_name} from ${subgroupName}?`)) return
    startTransition(async () => {
      const result = await removeSubgroupMember({ membershipId: member.id })
      if (!result.success) {
        alert(result.error ?? `Could not remove ${member.full_name}. Please try again.`)
        return
      }
      router.refresh()
    })
  }

  return (
    <button
      type="button"
      onClick={handleRemove}
      disabled={isPending}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50 transition-colors"
      title={`Remove ${member.full_name}`}
      aria-label={`Remove ${member.full_name}`}
    >
      <UserMinus size={15} />
    </button>
  )
}
