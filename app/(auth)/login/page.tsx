'use client'

import Link from 'next/link'
import { useState } from 'react'
import { AuthShell } from '@/components/shared/auth-shell'

const INPUT_CLASS =
  'h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground shadow-(--surface-shadow) outline-none transition focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      const data = await res.json()

      if (!res.ok || !data.redirect) {
        setError(data.error ?? 'Login failed')
        setLoading(false)
        return
      }

      window.location.href = data.redirect
    } catch {
      setError('Something went wrong')
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Welcome back</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Sign in with the account from your invitation.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <label htmlFor="login-email" className="block text-sm font-medium text-foreground">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-sm font-medium text-foreground">
              Password
            </label>
            <Link
              href="/reset-password"
              className="text-sm text-muted-foreground transition-colors hover:text-brand"
            >
              Forgot your password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className={INPUT_CLASS}
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-xl bg-brand text-sm font-medium text-brand-foreground shadow-(--surface-shadow) transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50"
        >
          {loading ? 'Signing in\u2026' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  )
}
