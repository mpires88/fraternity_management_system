'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { invitePlatformAdmin, revokePlatformAdmin } from '@/actions/platform-admins.action'
import {
  EmptyCard,
  PA_INPUT,
  PA_PANEL,
  PA_PILL,
  PA_PRIMARY,
} from '@/components/platform-admin/pa-ui'
import { MemberAvatar } from '@/components/shared/member-avatar'

type Admin = { id: string; email: string; created_at: string | null }

export function AdminsManager({ admins, myUserId }: { admins: Admin[]; myUserId: string }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await invitePlatformAdmin({ email: email.trim() })
      if (result.success) {
        setNotice(`${result.data?.name ?? email} is now a platform admin.`)
        setEmail('')
        router.refresh()
      } else {
        setError(result.error ?? 'Invite failed')
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleRevoke(admin: Admin) {
    const self = admin.id === myUserId
    if (
      !confirm(
        self
          ? 'Remove YOURSELF as a platform admin? You will immediately lose access to /platform-admin.'
          : `Remove ${admin.email} as a platform admin? They immediately lose all platform access.`
      )
    )
      return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await revokePlatformAdmin({ admin_id: admin.id })
      if (result.success) {
        router.refresh()
      } else {
        setError(result.error ?? 'Revoke failed')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-foreground"
        >
          {notice}
        </div>
      )}

      <form onSubmit={handleInvite} className={`${PA_PANEL} p-5`}>
        <label htmlFor="invite-email" className="block text-[13px] font-semibold text-foreground">
          Add an administrator by email
        </label>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <input
            id="invite-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="person@example.com"
            aria-describedby="invite-email-hint"
            className={`${PA_INPUT} min-w-0 flex-1`}
          />
          <button type="submit" disabled={busy || !email.trim()} className={PA_PRIMARY}>
            {busy ? 'Working…' : 'Add'}
          </button>
        </div>
        <p id="invite-email-hint" className="mt-2 text-[13px] text-muted-foreground">
          They must already have an account and have signed in at least once. Platform
          administrators can see and manage every organization.
        </p>
      </form>

      {admins.length === 0 ? (
        <EmptyCard title="No platform administrators found" />
      ) : (
        <ul className={`${PA_PANEL} divide-y divide-border`}>
          {admins.map((admin) => (
            <li key={admin.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <MemberAvatar fullName={admin.email ?? '?'} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {admin.email}
                  {admin.id === myUserId && (
                    <span className={`${PA_PILL} ml-2 bg-muted text-muted-foreground`}>You</span>
                  )}
                </p>
                {admin.created_at && (
                  <p className="text-xs text-muted-foreground">
                    Added {new Date(admin.created_at).toLocaleDateString()}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={busy || admins.length <= 1}
                title={
                  admins.length <= 1
                    ? 'The last platform administrator cannot be removed'
                    : undefined
                }
                onClick={() => handleRevoke(admin)}
                className="rounded-full px-3 py-1.5 text-[13px] font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-40 transition-colors"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
