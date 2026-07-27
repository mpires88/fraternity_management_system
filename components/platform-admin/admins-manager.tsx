'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { invitePlatformAdmin, revokePlatformAdmin } from '@/actions/platform-admins.action'
import { Card, CardContent } from '@/components/ui/card'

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
        <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded px-3 py-2">
          {error}
        </div>
      )}
      {notice && (
        <div className="text-sm text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 rounded px-3 py-2">
          {notice}
        </div>
      )}

      <form onSubmit={handleInvite} className="flex items-end gap-2">
        <div className="flex-1">
          <label htmlFor="invite-email" className="text-xs font-medium text-muted-foreground">
            Invite a platform admin by email
          </label>
          <input
            id="invite-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="person@example.com"
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <p className="mt-1 text-xs text-muted-foreground">
            They must already have an account (signed in at least once); platform admins can see and
            manage every tenant.
          </p>
        </div>
        <button
          type="submit"
          disabled={busy || !email.trim()}
          className="px-3 py-2 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {busy ? 'Working…' : 'Invite'}
        </button>
      </form>

      <div className="space-y-3">
        {admins.map((admin) => (
          <Card key={admin.id}>
            <CardContent className="pt-0">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {admin.email}
                    {admin.id === myUserId && (
                      <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono truncate">{admin.id}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {admin.created_at && (
                    <p className="text-xs text-muted-foreground">
                      Added {new Date(admin.created_at).toLocaleDateString()}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={busy || admins.length <= 1}
                    title={
                      admins.length <= 1 ? 'The last platform admin cannot be removed' : undefined
                    }
                    onClick={() => handleRevoke(admin)}
                    className="text-xs px-2 py-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 transition-colors"
                  >
                    Revoke
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {admins.length === 0 && (
          <p className="text-sm text-muted-foreground py-8 text-center">No platform admins found</p>
        )}
      </div>
    </div>
  )
}
