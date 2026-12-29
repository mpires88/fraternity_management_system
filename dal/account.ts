import { createClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import type { DeviceSession } from '@/lib/utils/devices'

/**
 * Checks a password without touching anyone's session: a throwaway client
 * that keeps nothing. Used before a change that could lock the real owner
 * out (the sign-in email), so that an unlocked laptop is not enough.
 */
export async function isPasswordCorrectDal(email: string, password: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return false
  const probe = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
  const { data, error } = await probe.auth.signInWithPassword({ email, password })
  if (error || !data.session) return false
  // 'local' ends only the probe's own session; the default would sign the
  // person out on every device, this one included.
  await probe.auth.signOut({ scope: 'local' })
  return true
}

/**
 * Sets the email an account signs in with. Service role, and no
 * confirmation email: the caller has just proven the password. Returns a
 * message when it cannot be done.
 */
export async function setSignInEmailDal(
  admin: DbClient,
  authUserId: string,
  email: string
): Promise<string | null> {
  const { error } = await admin.auth.admin.updateUserById(authUserId, {
    email,
    email_confirm: true,
  })
  if (!error) return null
  return /already|registered|exists/i.test(error.message)
    ? 'Another account already signs in with that email.'
    : 'Your sign-in email could not be changed. Please try again.'
}

/** Sets a new password. Service role: the caller has just proven the old one. */
export async function setPasswordDal(
  admin: DbClient,
  authUserId: string,
  password: string
): Promise<boolean> {
  const { error } = await admin.auth.admin.updateUserById(authUserId, { password })
  return !error
}

/**
 * Signs this browser in with the given password, on the caller's own
 * cookie client. Used straight after a password change, which ends every
 * session the account had.
 */
export async function signInDal(
  supabase: DbClient,
  email: string,
  password: string
): Promise<boolean> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  return !error
}

// Not in the generated types until `npm run types:db` is re-run.
function untyped(supabase: DbClient) {
  return supabase as unknown as {
    rpc: (
      fn: string,
      args?: Record<string, unknown>
    ) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>
  }
}

/** The devices signed in to the caller's account, this one first. */
export async function getMySessionsDal(supabase: DbClient): Promise<DeviceSession[]> {
  const { data } = await untyped(supabase).rpc('get_my_sessions')
  return (data as DeviceSession[] | null) ?? []
}

/** Signs one of the caller's other devices out; false when nothing was ended. */
export async function endMySessionDal(supabase: DbClient, sessionId: string): Promise<boolean> {
  const { data, error } = await untyped(supabase).rpc('end_my_session', {
    p_session_id: sessionId,
  })
  return !error && data === true
}

/** Signs the caller out everywhere but here; returns how many devices. */
export async function endMyOtherSessionsDal(supabase: DbClient): Promise<number> {
  const { data, error } = await untyped(supabase).rpc('end_my_other_sessions')
  return error ? 0 : Number(data ?? 0)
}

/**
 * Ends every session of an account. Service role: used after a recovery
 * link, so whoever held the old sign-in is put out.
 */
export async function endAllSessionsDal(admin: DbClient, authUserId: string): Promise<boolean> {
  const { error } = await untyped(admin).rpc('end_all_sessions', { p_user_id: authUserId })
  return !error
}
