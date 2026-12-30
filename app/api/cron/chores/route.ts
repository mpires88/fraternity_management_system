import { NextResponse } from 'next/server'
import { runChoreTimerDal } from '@/dal/chores'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

/**
 * The chore timer between daily runs (Phase 29.6): records misses, fills in
 * coming turns and sends "open now", "you missed it" and "up for grabs"
 * notices close to when they happen. Safe to call as often as wanted; each
 * notice is sent once. Not scheduled in vercel.json: see docs/DEV.md.
 */
export async function GET(request: Request) {
  // Fail closed: with CRON_SECRET unset the comparison below would accept the
  // literal header "Bearer undefined".
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    return NextResponse.json({ error: 'Cron is not configured' }, { status: 503 })
  }
  if (request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const chores = await runChoreTimerDal(createServiceRoleClient(), false)
  return NextResponse.json({ chores })
}
