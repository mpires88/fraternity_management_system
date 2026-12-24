'use client'

import { Check, KeyRound, Send } from 'lucide-react'
import { useState, useTransition } from 'react'
import { sendRecoveryLink } from '@/actions/members/send-recovery-link.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FIELD_INPUT, FIELD_LABEL, FormDialog } from '@/components/ui/form-dialog'
import type { LoginState } from '@/lib/utils/member-invites'
import { ERROR_BANNER } from './member-styles'
import { type InvitePerson, SendInviteDialog } from './send-invite-dialog'

/**
 * On a member's profile: for the group's admins, an invite link for
 * someone who has never signed in; for platform admins, a recovery link
 * for someone who has but lost the email on their account.
 */
export function SignInHelpButton({
  person,
  login,
  canRecover,
  canEmail = false,
}: {
  person: InvitePerson
  login: { state: LoginState; hasOpenInvite: boolean }
  /** recovery links are for platform admins only */
  canRecover: boolean
  canEmail?: boolean
}) {
  const [open, setOpen] = useState(false)
  const signedIn = login.state === 'signed_in'
  if (signedIn && !canRecover) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${PILL} ${PILL_QUIET} gap-1.5`}
      >
        {signedIn ? (
          <KeyRound size={13} aria-hidden="true" />
        ) : (
          <Send size={13} aria-hidden="true" />
        )}
        {signedIn ? 'Sign-in recovery' : 'Invite link'}
      </button>
      {open &&
        (signedIn ? (
          <RecoveryDialog person={person} onClose={() => setOpen(false)} />
        ) : (
          <SendInviteDialog
            person={person}
            hasOpenInvite={login.hasOpenInvite}
            canEmail={canEmail}
            onClose={() => setOpen(false)}
          />
        ))}
    </>
  )
}

function RecoveryDialog({ person, onClose }: { person: InvitePerson; onClose: () => void }) {
  const [email, setEmail] = useState('')
  const [sure, setSure] = useState(false)
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()

  function make(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await sendRecoveryLink({ personId: person.id, email: email.trim() })
      if (!result.success || !result.data) {
        setError(result.error ?? 'The recovery link could not be made. Please try again.')
        return
      }
      setLink(`${window.location.origin}${result.data.claimPath}`)
    })
  }

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setError('Could not copy. Select the link and copy it yourself.')
    }
  }

  if (link) {
    return (
      <FormDialog
        title={`Recovery link for ${person.full_name}`}
        description={`Nothing was emailed. Send this link to ${email.trim()} yourself. It works once, for 3 days.`}
        onClose={onClose}
        footer={
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_BRAND}`}>
            Done
          </button>
        }
      >
        <div>
          <label htmlFor="recovery-link" className={FIELD_LABEL}>
            Their recovery link
          </label>
          <div className="flex items-center gap-2">
            <input
              id="recovery-link"
              type="text"
              readOnly
              value={link}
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
        <p className="text-[13px] text-muted-foreground">
          {person.full_name} and the admins of this group have been told a link was made.
        </p>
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
      title={`Sign-in recovery for ${person.full_name}`}
      description="For a member who can no longer get into the email on their account, so “Forgot your password?” does not reach them."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="submit"
            form="recovery-form"
            disabled={isPending || !sure}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
          >
            {isPending ? 'Making…' : 'Make recovery link'}
          </button>
        </>
      }
    >
      <form id="recovery-form" onSubmit={make} className="space-y-4">
        <div>
          <label htmlFor="recovery-email" className={FIELD_LABEL}>
            The email they use now
          </label>
          <input
            id="recovery-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={FIELD_INPUT}
          />
          <p className="mt-1 text-[13px] text-muted-foreground">
            The link only works with this email, and it becomes the email they sign in with.
          </p>
        </div>
        <div className="rounded-xl bg-warning/10 px-3.5 py-3 text-[13px] text-foreground">
          <p>
            Whoever uses this link takes over {person.full_name}&apos;s sign-in. Make one only when
            you are sure the request really comes from them: call them, or ask in person.
          </p>
          <label className="mt-2.5 flex items-start gap-2">
            <input
              type="checkbox"
              checked={sure}
              onChange={(e) => setSure(e.target.checked)}
              className="mt-0.5"
            />
            <span>I have checked this is {person.full_name}.</span>
          </label>
        </div>
        <p className="text-[13px] text-muted-foreground">
          They and the admins of this group are told when a link is made.
        </p>
        {error && (
          <p role="alert" className={ERROR_BANNER}>
            {error}
          </p>
        )}
      </form>
    </FormDialog>
  )
}
