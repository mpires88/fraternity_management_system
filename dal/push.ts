import type { SupabaseClient } from '@supabase/supabase-js'
import webpush from 'web-push'
import type { DbClient, MutationResult } from '@/dal/types'
import { logger } from '@/lib/logging'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { canSendPush, isPushEndpoint, pushPayload, pushServiceFrom } from '@/lib/utils/push'

const log = logger.child({ feature: 'push' })

// `push_subscriptions`, `platform_settings.push_enabled` and the two
// functions (migration 20261226000002) are not in the generated types
// until `npm run types:db` is re-run.
const untyped = (supabase: DbClient) => supabase as unknown as SupabaseClient

/** Is the site switch on? Readable by anyone signed in, like the email switches. */
export async function getPushEnabledDal(supabase: DbClient): Promise<boolean> {
  const { data } = await untyped(supabase)
    .from('platform_settings')
    .select('push_enabled')
    .maybeSingle()
  return (data as { push_enabled?: boolean } | null)?.push_enabled === true
}

/** Platform admins only (RLS). */
export async function updatePushEnabledDal(
  supabase: DbClient,
  enabled: boolean,
  updatedBy: string
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase)
    .from('platform_settings')
    .update({ push_enabled: enabled, updated_by: updatedBy, updated_at: new Date().toISOString() })
    .eq('id', true)
    .select('id')
  if (error) return { success: false, error: error.message }
  if (!data?.length) {
    return { success: false, error: 'Settings not saved — platform admin required' }
  }
  return { success: true }
}

export async function savePushSubscriptionDal(
  supabase: DbClient,
  input: { endpoint: string; p256dh: string; auth: string; user_agent: string | null }
): Promise<MutationResult<void>> {
  const { data, error } = await untyped(supabase).rpc('save_push_subscription', {
    p_endpoint: input.endpoint,
    p_p256dh: input.p256dh,
    p_auth: input.auth,
    p_user_agent: input.user_agent,
  })
  if (error || !data) return { success: false, error: error?.message ?? 'Not saved' }
  return { success: true }
}

/** Turns it off for one device. A device that was not on is not an error. */
export async function deletePushSubscriptionDal(
  supabase: DbClient,
  endpoint: string
): Promise<MutationResult<void>> {
  const { error } = await untyped(supabase).rpc('delete_push_subscription', {
    p_endpoint: endpoint,
  })
  if (error) return { success: false, error: error.message }
  return { success: true }
}

type Sub = { id: string; person_id: string; endpoint: string; p256dh: string; auth: string }
export type PushMessage = {
  person_id: string
  title: string
  body?: string | null
  href?: string | null
}

/**
 * Sends each message to every device its person turned on. Best-effort and
 * silent: it never throws, and does nothing at all unless the site switch
 * is on and the server has its keys. Uses the service role, because the
 * sender is rarely the person being told (recurring finding #3). A device
 * the push service says is gone is forgotten.
 *
 * Returns how many devices were reached.
 */
export async function deliverPushDal(messages: PushMessage[]): Promise<number> {
  try {
    const service = pushServiceFrom(process.env)
    if (messages.length === 0 || !service.hasKeys || !service.hasSiteUrl) return 0
    const admin = createServiceRoleClient()
    if (!canSendPush(await getPushEnabledDal(admin), service)) return 0

    const people = [...new Set(messages.map((m) => m.person_id))]
    const { data } = await untyped(admin)
      .from('push_subscriptions')
      .select('id, person_id, endpoint, p256dh, auth')
      .in('person_id', people)
    const subs = ((data ?? []) as Sub[]).filter((s) => isPushEndpoint(s.endpoint))
    if (subs.length === 0) return 0

    const vapid = {
      subject: process.env.NEXT_PUBLIC_APP_URL?.trim() ?? '',
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ?? '',
      privateKey: process.env.VAPID_PRIVATE_KEY?.trim() ?? '',
    }
    const gone: string[] = []
    let reached = 0
    await Promise.all(
      messages.flatMap((m) =>
        subs
          .filter((s) => s.person_id === m.person_id)
          .map(async (s) => {
            try {
              await webpush.sendNotification(
                { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
                JSON.stringify(pushPayload(m)),
                { vapidDetails: vapid, TTL: 60 * 60 * 24, timeout: 5000 }
              )
              reached++
            } catch (err) {
              const status = (err as { statusCode?: number }).statusCode
              if (status === 404 || status === 410) gone.push(s.id)
              else log.warn('push not delivered', { status })
            }
          })
      )
    )
    if (gone.length > 0) {
      await untyped(admin)
        .from('push_subscriptions')
        .delete()
        .in('id', [...new Set(gone)])
    }
    return reached
  } catch (err) {
    log.error(err, { step: 'deliverPush' })
    return 0
  }
}
