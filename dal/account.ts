import { createClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'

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
