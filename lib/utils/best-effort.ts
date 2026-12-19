import { logger } from '@/lib/logging'

const log = logger.child({ feature: 'best-effort' })

/**
 * Runs a side effect that must never fail the caller (notifications after a
 * mutation has already committed). Failures are logged with a label, not
 * swallowed — a silent catch here is what hid the cross-group notification
 * bug (CLAUDE.md recurring finding #3).
 */
export async function bestEffort(label: string, fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn()
  } catch (error) {
    log.error(error, { label })
  }
}
