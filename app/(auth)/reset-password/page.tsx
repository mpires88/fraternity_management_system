'use client'

import { ArrowLeft, MailCheck } from 'lucide-react'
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

export default function ResetPasswordPage() {
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/api/auth/callback?next=/update-password`,
    })

    if (resetError) {
      setError(resetError.message)
      setLoading(false)
      return
    }

    setSent(true)
    setLoading(false)
  }

  return (
    <AuthShell>
      {sent ? (
        <div role="status">
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/15 text-success"
          >
            <MailCheck size={22} />
          </span>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground">
            Check your email
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            If <span className="font-medium text-foreground">{email}</span> has an account, a link
            to choose a new password is on its way. It can take a few minutes, and it may land in
            your spam folder.
          </p>
          <Link href="/login" className={`${AUTH_BUTTON} mt-8`}>
            Back to sign in
          </Link>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="mt-4 w-full text-center text-sm text-muted-foreground transition-colors hover:text-brand"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Forgot your password?
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter the email you sign in with and we&apos;ll send you a link to choose a new one.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <label htmlFor="reset-email" className={AUTH_LABEL}>
                Email
              </label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={AUTH_INPUT}
              />
            </div>

            {error && (
              <p role="alert" className={AUTH_ERROR}>
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className={AUTH_BUTTON}>
              {loading ? 'Sending\u2026' : 'Send the link'}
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
