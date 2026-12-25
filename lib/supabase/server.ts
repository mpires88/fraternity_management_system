import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import type { Database } from './types'

/**
 * Creates a typed Supabase server client.
 *
 * Reads currentOrgId from the cookie jar and injects it as the x-org-id
 * request header. That header is app-level UX state only — no RLS policy
 * reads it; database security is auth.uid()-based.
 *
 * Passes the browser's User-Agent on, so the sign-in it makes is recorded
 * under the person's own browser (My settings → Devices) and not as the
 * server's.
 *
 * Wrapped in React cache() so layout + page share one client per request.
 */
export const createClient = cache(async () => {
  const cookieStore = await cookies()
  const currentOrgId = cookieStore.get('currentOrgId')?.value
  const userAgent = (await headers()).get('user-agent')

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // Called from middleware — safe to ignore.
          }
        },
      },
      global: {
        headers: {
          ...(currentOrgId ? { 'x-org-id': currentOrgId } : {}),
          ...(userAgent ? { 'User-Agent': userAgent } : {}),
        },
      },
    }
  )
})

/**
 * Per-request memoized auth lookup. The group layout and every page under it
 * both need the user during one navigation — only the first call hits the
 * Auth endpoint.
 */
export const getAuthUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})
