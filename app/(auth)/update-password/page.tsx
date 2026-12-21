'use client'

import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import {
  AUTH_BACK,
  AUTH_BUTTON,
  AUTH_ERROR,
  AUTH_INPUT,
  AUTH_LABEL,
  AuthShell,
} from '@/components/shared/auth-shell'
import { createClient } from '@/lib/supabase/client'

export default function UpdatePasswordPage() {
  const supabase = createClient()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [done, setDone] = useState(false)
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setExpired(false)

    if (password.length < 8) {
      setError('Your password needs at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match. Type them again.')
      return
    }

    setLoading(true)
    const { error: updateError } = await supabase.auth.updateUser({ password })

    if (updateError) {
      // No session means the emailed link expired or was already used.
      const expired = /session/i.test(updateError.message)
      setExpired(expired)
      setError(expired ? 'This link has expired or was already used.' : updateError.message)
      setLoading(false)
      return
    }

    setDone(true)
    setLoading(false)
  }

  const longEnough = password.length >= 8

  return (
    <AuthShell>
      {done ? (
        <div role="status">
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/15 text-success"
          >
            <Check size={22} />
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground">
            Password changed
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Use your new password the next time you sign in.
          </p>
          <Link href="/login" className={`${AUTH_BUTTON} mt-8`}>
            Sign in
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Choose a new password
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Pick something you don&apos;t use anywhere else.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="new-password" className={AUTH_LABEL}>
                  New password
                </label>
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-pressed={show}
                  className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand"
                >
                  {show ? (
                    <EyeOff size={14} aria-hidden="true" />
                  ) : (
                    <Eye size={14} aria-hidden="true" />
                  )}
                  {show ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="new-password"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                aria-describedby="new-password-hint"
                className={AUTH_INPUT}
              />
              <p
                id="new-password-hint"
                className={`flex items-center gap-1.5 text-xs ${
                  longEnough ? 'text-success' : 'text-muted-foreground'
                }`}
              >
                {longEnough && <Check size={12} aria-hidden="true" />}
                At least 8 characters
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="confirm-password" className={AUTH_LABEL}>
                Type it again
              </label>
              <input
                id="confirm-password"
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={8}
                className={AUTH_INPUT}
              />
            </div>

            {error && (
              <p role="alert" className={AUTH_ERROR}>
                {error}
                {expired && (
                  <>
                    {' '}
                    <Link href="/reset-password" className="font-medium underline">
                      Send me a new link
                    </Link>
                  </>
                )}
              </p>
            )}

            <button type="submit" disabled={loading} className={AUTH_BUTTON}>
              {loading ? 'Saving\u2026' : 'Save new password'}
            </button>
          </form>

          <p className="mt-6 text-center">
            <Link href="/login" className={AUTH_BACK}>
              <ArrowLeft size={14} aria-hidden="true" />
              Back to sign in
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  )
}
