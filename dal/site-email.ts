import { Resend } from 'resend'
import type { DbClient } from '@/dal/types'
import { EMAIL_FROM } from '@/lib/constants/notifications'
import { logger } from '@/lib/logging'
import type { SiteEmail } from '@/lib/utils/site-email'

export type OutgoingEmail = SiteEmail & { to: string[] }

/**
 * Sends each message on its own; returns, in order, whether each went.
 * Never throws: with no key, or when the service refuses, the answer is
 * false and the caller says "not sent". Callers check the platform switch
 * first (`canSendEmail`), so this is not reached while email is off.
 */
export async function sendEmailsDal(messages: OutgoingEmail[]): Promise<boolean[]> {
  const key = process.env.RESEND_API_KEY?.trim()
  if (!key || messages.length === 0) return messages.map(() => false)
  const resend = new Resend(key)
  const results: boolean[] = []
  for (const m of messages) {
    try {
      const { error } = await resend.emails.send({
        from: EMAIL_FROM,
        to: m.to,
        subject: m.subject,
        html: m.html,
        text: m.text,
      })
      if (error)
        logger.error(new Error(`email not sent: ${error.message}`), { scope: 'sendEmailsDal' })
      results.push(!error)
    } catch (e) {
      logger.error(e instanceof Error ? e : new Error(String(e)), { scope: 'sendEmailsDal' })
      results.push(false)
    }
  }
  return results
}

/** Records that an invite link was emailed. Service role: admins cannot write claim_tokens. */
export async function markInviteEmailedDal(admin: DbClient, token: string): Promise<void> {
  // `emailed_at` is not in the generated types until `npm run types:db` is re-run.
  await (
    admin as unknown as {
      from: (t: string) => {
        update: (v: Record<string, unknown>) => {
          eq: (c: string, v: string) => Promise<{ error: unknown }>
        }
      }
    }
  )
    .from('claim_tokens')
    .update({ emailed_at: new Date().toISOString() })
    .eq('token', token)
}
