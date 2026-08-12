import { createClient } from '@supabase/supabase-js'
import type { DbClient } from '@/dal/types'
import type { Database } from '@/lib/supabase/types'

/**
 * The one service-role client factory. Server-side only — bypasses RLS, so
 * every call site must gate app-side first (recurring finding #5) and scope
 * the client to the narrowest read/write it exists for.
 */
export function createServiceRoleClient(): DbClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  }
  return createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
