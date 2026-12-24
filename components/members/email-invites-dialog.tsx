'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { emailMemberInvites } from '@/actions/members/email-member-invites.action'
import { PILL, PILL_BRAND, PILL_QUIET } from '@/components/home/pill-styles'
import { FormDialog } from '@/components/ui/form-dialog'
import type { MemberLogin } from '@/lib/utils/member-invites'
import { inviteRecipients } from '@/lib/utils/site-email'
import { ERROR_BANNER } from './member-styles'
import type { InvitePerson } from './send-invite-dialog'

const DAY: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }

type Outcome = { name: string; sent: boolean; detail: string }

/**
 * Emails invite links to the people the admin picks among those who have
 * not signed in. Nobody is picked to start; "Everyone" picks them all.
 */
export function EmailInvitesDialog({
  people,
  logins,
  onClose,
}: {
  /** members who have not signed in */
  people: InvitePerson[]
  logins: Map<string, MemberLogin>
  onClose: () => void
}) {
  const router = useRouter()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [outcomes, setOutcomes] = useState<Outcome[] | null>(null)
  const [error, setError] = useState('')
  const [isPending, startTransition] = useTransition()
  const rows = useMemo(
    () =>
      people.map((p) => ({
        person: p,
        to: inviteRecipients(p.school_email, p.personal_email),
        emailedAt: logins.get(p.id)?.invite_emailed_at ?? null,
      })),
    [people, logins]
  )
  const reachable = rows.filter((r) => r.to.length > 0)
  const all = reachable.length > 0 && reachable.every((r) => picked.has(r.person.id))

  function toggle(id: string) {
    const next = new Set(picked)
    if (!next.delete(id)) next.add(id)
    setPicked(next)
  }

  function send() {
    setError('')
    // The server takes 100 at a time.
    const ids = [...picked].slice(0, 100)
    startTransition(async () => {
      const result = await emailMemberInvites({ personIds: ids })
      if (!result.success || !result.data) {
        setError(result.error ?? 'The invites could not be sent. Please try again.')
        return
      }
      const nameOf = new Map(people.map((p) => [p.id, p.full_name]))
      setOutcomes(
        result.data.results.map((r) => ({
          name: nameOf.get(r.personId) ?? 'Someone',
          sent: r.sent,
          detail: r.sent ? r.to.join(', ') : r.reason,
        }))
      )
      router.refresh()
    })
  }

  if (outcomes) {
    const sent = outcomes.filter((o) => o.sent)
    const failed = outcomes.filter((o) => !o.sent)
    return (
      <FormDialog
        title={sent.length === 1 ? '1 invite sent' : `${sent.length} invites sent`}
        description="Each link works once, for 30 days. People who have not signed in keep showing on the Members page."
        onClose={onClose}
        footer={
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_BRAND}`}>
            Done
          </button>
        }
      >
        {failed.length > 0 && (
          <div className="rounded-xl bg-warning/10 px-3.5 py-3">
            <p className="text-sm font-medium text-foreground">
              {failed.length === 1 ? '1 was not sent' : `${failed.length} were not sent`}
            </p>
            <ul className="mt-1.5 space-y-1 text-[13px] text-foreground">
              {failed.map((o) => (
                <li key={o.name + o.detail}>
                  <span className="font-medium">{o.name}:</span> {o.detail}
                </li>
              ))}
            </ul>
          </div>
        )}
        {sent.length > 0 && (
          <ul className="max-h-64 space-y-1 overflow-y-auto text-[13px] text-muted-foreground">
            {sent.map((o) => (
              <li key={o.name + o.detail}>
                <span className="font-medium text-foreground">{o.name}</span> · {o.detail}
              </li>
            ))}
          </ul>
        )}
      </FormDialog>
    )
  }

  return (
    <FormDialog
      title="Email invites"
      description="Pick who gets an invite by email. Each person gets a fresh link at the emails on their profile; an older link they have stops working."
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" onClick={onClose} className={`${PILL} ${PILL_QUIET}`}>
            Cancel
          </button>
          <button
            type="button"
            onClick={send}
            disabled={isPending || picked.size === 0}
            className={`${PILL} ${PILL_BRAND} disabled:opacity-60`}
          >
            {isPending
              ? 'Sending…'
              : picked.size === 0
                ? 'Send invites'
                : picked.size === 1
                  ? 'Send 1 invite'
                  : `Send ${picked.size} invites`}
          </button>
        </>
      }
    >
      <label className="flex items-center gap-2.5 border-b border-border pb-3 text-sm font-medium text-foreground">
        <input
          type="checkbox"
          checked={all}
          onChange={() => setPicked(all ? new Set() : new Set(reachable.map((r) => r.person.id)))}
        />
        Everyone who has not signed in
        <span className="font-normal text-muted-foreground">{reachable.length}</span>
      </label>
      <ul className="max-h-[46vh] divide-y divide-border overflow-y-auto">
        {rows.map(({ person, to, emailedAt }) => (
          <li key={person.id}>
            <label className="flex items-start gap-2.5 py-2.5">
              <input
                type="checkbox"
                className="mt-1"
                disabled={to.length === 0}
                checked={picked.has(person.id)}
                onChange={() => toggle(person.id)}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">
                  {person.full_name}
                </span>
                <span className="block break-words text-[13px] text-muted-foreground">
                  {to.length > 0 ? to.join(' · ') : 'No email on their profile'}
                </span>
              </span>
              {emailedAt && (
                <span className="shrink-0 text-xs text-muted-foreground">
                  Emailed {new Date(emailedAt).toLocaleDateString('en-US', DAY)}
                </span>
              )}
            </label>
          </li>
        ))}
      </ul>
      {picked.size > 100 && (
        <p className="text-[13px] text-muted-foreground">
          The first 100 are sent now. Open this again for the rest.
        </p>
      )}
      {error && (
        <p role="alert" className={ERROR_BANNER}>
          {error}
        </p>
      )}
    </FormDialog>
  )
}
