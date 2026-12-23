'use client'

import { ArrowLeft, Eye, EyeOff, MailWarning, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  acceptInvite,
  type ClaimTokenInfo,
  claimRecord,
  getClaimTokenInfo,
} from '@/actions/auth/claim-record.action'
import {
  AUTH_BACK,
  AUTH_BUTTON,
  AUTH_ERROR,
  AUTH_INPUT,
  AUTH_LABEL,
  AuthShell,
} from '@/components/shared/auth-shell'
import { createClient } from '@/lib/supabase/client'

type TokenInfo = ClaimTokenInfo

export default function ClaimPage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const supabase = createClient()

  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'info' | 'signup' | 'login' | 'claiming'>('info')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [formError, setFormError] = useState('')
  const [formLoading, setFormLoading] = useState(false)

  useEffect(() => {
    async function loadToken() {
      const infoResult = await getClaimTokenInfo({ token })
      if (!infoResult.success || !infoResult.data) {
        setError(
          'This link is not a valid invitation. Ask one of your officers to send you a new one.'
        )
        setLoading(false)
        return
      }

      setTokenInfo(infoResult.data)
      setLoading(false)

      // If user is already logged in, try to claim immediately
      const {
        data: { user },
      } = await supabase.auth.getUser()
      // A recovery link sets a new sign-in; it is never attached to whoever
      // happens to be signed in on this device.
      if (infoResult.data.kind === 'recovery') {
        if (!infoResult.data.expired && !infoResult.data.claimed) setMode('signup')
        return
      }
      if (user) {
        setMode('claiming')
        const result = await claimRecord({ token })
        if (result.success && result.data) {
          if ('error' in result.data) {
            setError(result.data.error as string)
            setMode('info')
          } else {
            router.push('/')
          }
        } else if (!result.success) {
          setError(result.error ?? 'We could not add you to the group. Please try again.')
          setMode('info')
        }
      }
    }
    loadToken()
  }, [token, supabase, router])

  // Signs in through the server, the same way the sign-in page does, so the
  // session cookie is set there. Returns a message when it fails.
  async function signIn(withEmail: string, withPassword: string): Promise<string | null> {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: withEmail, password: withPassword }),
      })
      if (res.ok) return null
      const data = await res.json().catch(() => null)
      return data?.error ?? 'That email and password did not work.'
    } catch {
      return 'We could not reach the server. Please try again.'
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    if (password.length < 8) {
      setFormError('Your password needs at least 8 characters.')
      return
    }
    setFormLoading(true)

    // The server checks the link and the email, makes the account and ties
    // it to the profile; then we sign in with what was just chosen.
    const result = await acceptInvite({ token, email, password })
    if (result.success && result.data) {
      if ('error' in result.data) {
        setFormError(result.data.error as string)
        setFormLoading(false)
        return
      }
      if (await signIn(email, password)) {
        setFormError('Your account is ready. Go to sign in and use the password you just chose.')
        setFormLoading(false)
        return
      }
      router.push('/')
    } else {
      setFormError(result.error ?? 'We could not add you to the group. Please try again.')
      setFormLoading(false)
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setFormError('')
    setFormLoading(true)

    const loginError = await signIn(email, password)
    if (loginError) {
      setFormError(loginError)
      setFormLoading(false)
      return
    }

    const result = await claimRecord({ token })
    if (result.success && result.data) {
      if ('error' in result.data) {
        setFormError(result.data.error as string)
        setFormLoading(false)
        return
      }
      router.push('/')
    } else {
      setFormError(result.error ?? 'We could not add you to the group. Please try again.')
      setFormLoading(false)
    }
  }

  function open(next: 'info' | 'signup' | 'login') {
    setFormError('')
    setPassword('')
    setShow(false)
    setMode(next)
  }

  if (loading || mode === 'claiming') {
    return (
      <AuthShell>
        <p role="status" className="text-sm text-muted-foreground">
          {loading ? 'Opening your invitation\u2026' : 'Adding you to the group\u2026'}
        </p>
      </AuthShell>
    )
  }

  if (error || tokenInfo?.expired || tokenInfo?.claimed) {
    const used = !error && tokenInfo?.claimed
    return (
      <AuthShell>
        <span
          aria-hidden="true"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warning/15 text-warning"
        >
          <MailWarning size={22} />
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-foreground">
          {error
            ? 'This invitation didn\u2019t work'
            : used
              ? 'This link was already used'
              : 'This link has expired'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error ||
            (used
              ? 'If you were the one who used it, sign in with the account you made.'
              : 'Ask one of your officers to send you a new one.')}
        </p>
        <Link href="/login" className={`${AUTH_BUTTON} mt-8`}>
          Go to sign in
        </Link>
      </AuthShell>
    )
  }

  const isSignup = mode === 'signup'
  const isRecovery = tokenInfo?.kind === 'recovery'

  return (
    <AuthShell>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        {isRecovery ? 'Reset your sign-in' : 'You\u2019re invited'}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {mode === 'info'
          ? 'Check this is you, then choose how to join.'
          : isRecovery
            ? 'Set the email and password you will sign in with from now on. Your old ones stop working.'
            : isSignup
              ? 'Make the account you will sign in with from now on.'
              : 'Sign in and we\u2019ll add this group to your account.'}
      </p>

      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-(--surface-shadow)">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand"
        >
          <UserRound size={18} />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">
            {tokenInfo?.personName}
          </span>
          <span className="block text-sm text-muted-foreground">
            {isRecovery ? 'Member of' : 'Joining'} {tokenInfo?.groupName}
          </span>
          {tokenInfo?.groupContext && (
            <span className="block text-xs text-muted-foreground">{tokenInfo.groupContext}</span>
          )}
        </span>
      </div>

      {mode === 'info' ? (
        <div className="mt-6 space-y-3">
          <button type="button" onClick={() => open('signup')} className={AUTH_BUTTON}>
            Create my account
          </button>
          <button
            type="button"
            onClick={() => open('login')}
            className="flex h-11 w-full items-center justify-center rounded-xl border border-border bg-card text-sm font-medium text-foreground shadow-(--surface-shadow) transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            I already have an account
          </button>
          <p className="pt-2 text-xs text-muted-foreground">
            Not {tokenInfo?.personName}? Don&apos;t use this link. Ask your officers for your own
            invitation.
          </p>
        </div>
      ) : (
        <>
          <form onSubmit={isSignup ? handleSignup : handleLogin} className="mt-6 space-y-5">
            <div className="space-y-2">
              <label htmlFor="claim-email" className={AUTH_LABEL}>
                Email
              </label>
              <input
                id="claim-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className={AUTH_INPUT}
              />
              {isSignup && (
                <p className="text-[13px] text-muted-foreground">
                  {isRecovery
                    ? 'Use the email you gave your officer for this link. It becomes the email you sign in with.'
                    : 'Use the school or personal email your chapter has for you. It becomes the email you sign in with.'}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="claim-password" className={AUTH_LABEL}>
                  {isSignup ? 'Choose a password' : 'Password'}
                </label>
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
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
                id="claim-password"
                type={show ? 'text' : 'password'}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={isSignup ? 8 : undefined}
                className={AUTH_INPUT}
              />
              {isSignup && <p className="text-xs text-muted-foreground">At least 8 characters</p>}
            </div>

            {formError && (
              <p role="alert" className={AUTH_ERROR}>
                {formError}
              </p>
            )}

            <button type="submit" disabled={formLoading} className={AUTH_BUTTON}>
              {isSignup
                ? formLoading
                  ? 'Creating your account\u2026'
                  : isRecovery
                    ? 'Set my new sign-in'
                    : 'Create account and join'
                : formLoading
                  ? 'Signing in\u2026'
                  : 'Sign in and join'}
            </button>
          </form>

          <p className={isRecovery ? 'hidden' : 'mt-6 text-center'}>
            <button type="button" onClick={() => open('info')} className={AUTH_BACK}>
              <ArrowLeft size={14} aria-hidden="true" />
              Back
            </button>
          </p>
        </>
      )}
    </AuthShell>
  )
}
