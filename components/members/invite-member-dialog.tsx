'use client'

import { Check, UserPlus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { inviteMember } from '@/actions/members/invite-member.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { usePeopleLimitPrompt } from '@/components/subscriptions/people-limit-prompt'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import { ERROR_BANNER } from './member-styles'

export type RoleOption = { id: string; name: string; slug: string; is_default: boolean | null }

export function InviteMemberButton({ roleTypes }: { roleTypes: RoleOption[] }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_BRAND} gap-1.5`}
      >
        <UserPlus size={14} aria-hidden="true" />
        Invite a member
      </button>
      {open && <InviteDialog roleTypes={roleTypes} onClose={() => setOpen(false)} />}
    </>
  )
}

function InviteDialog({ roleTypes, onClose }: { roleTypes: RoleOption[]; onClose: () => void }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const { guard, prompt } = usePeopleLimitPrompt()
  const [error, setError] = useState('')
  const [claimUrl, setClaimUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const defaultType = roleTypes.find((t) => t.is_default) ?? roleTypes[0]

  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [typeId, setTypeId] = useState(defaultType?.id ?? '')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await guard(() =>
        inviteMember({
          school_email: email,
          full_name: fullName,
          role_type_id: typeId,
        })
      )
      if (!result.success) {
        setError(result.error ?? 'Could not add this member. Please try again.')
        return
      }
      router.refresh()
      if (result.data?.claimUrl) {
        setClaimUrl(result.data.claimUrl)
      } else {
        onClose()
      }
    })
  }

  async function copy() {
    if (!claimUrl) return
    try {
      await navigator.clipboard.writeText(claimUrl)
      setCopied(true)
    } catch {
      setError('Could not copy. Select the link and copy it yourself.')
    }
  }

  if (claimUrl) {
    return (
      <FormDialog
        title={`${fullName} is on the list`}
        description="Nothing was emailed. Send this link yourself so they can set up their sign-in."
        onClose={onClose}
        footer={
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_BRAND}`}>
            Done
          </button>
        }
      >
        <div>
          <label htmlFor="invite-link" className={FIELD_LABEL}>
            Their invite link
          </label>
          <div className="flex items-center gap-2">
            <input
              id="invite-link"
              type="text"
              readOnly
              value={claimUrl}
              onFocus={(e) => e.target.select()}
              className={`${FIELD_INPUT} font-mono text-xs`}
            />
            <button
              type="button"
              onClick={copy}
              className={`${PILL} ${PILL_QUIET} gap-1.5 shrink-0`}
            >
              {copied && <Check size={14} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </FormDialog>
    )
  }

  return (
    <FormDialog
      title="Invite a member"
      description="Add someone to this group. You will get a link to send them."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="invite-member-form"
            disabled={isPending || !typeId}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-50`}
          >
            {isPending ? 'Adding…' : 'Add and get link'}
          </button>
        </>
      }
    >
      <form id="invite-member-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="invite-name" className={FIELD_LABEL}>
            Full name
          </label>
          <input
            id="invite-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            autoComplete="off"
            className={FIELD_INPUT}
          />
        </div>
        <div>
          <label htmlFor="invite-email" className={FIELD_LABEL}>
            Email
          </label>
          <input
            id="invite-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="off"
            className={FIELD_INPUT}
          />
          <p className="mt-1.5 text-xs text-muted-foreground">
            They will sign in with this address.
          </p>
        </div>
        <div>
          <label htmlFor="invite-role" className={FIELD_LABEL}>
            Role
          </label>
          <select
            id="invite-role"
            value={typeId}
            onChange={(e) => setTypeId(e.target.value)}
            className={FIELD_INPUT}
          >
            {roleTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </form>
      {prompt}
    </FormDialog>
  )
}
