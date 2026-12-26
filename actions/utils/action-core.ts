/**
 * Action Core Engine
 *
 * Single implementation of the auth → execute → revalidate → return pattern.
 * All public action helpers delegate here.
 *
 * NOT exported publicly — consumers use the named helpers in action-helpers.ts.
 */

import type { User } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import type { z } from 'zod'
import type { DbClient } from '@/dal/types'
import { DalError, UserFacingError } from '@/lib/errors'
import { logger } from '@/lib/logging'
import { createClient } from '@/lib/supabase/server'
import { blocksChanges, changesBlockedMessage, type Lapse, parseLapse } from '@/lib/utils/lapse'
import { resolveRevalidateTargets } from '@/lib/utils/revalidate-targets'
import type { ActionResult } from '@/types/actions'

const log = logger.child({ feature: 'action-core' })

export { DalError, UserFacingError } from '@/lib/errors'

// ============================================================================
// Context Types
// ============================================================================

export interface ActionContext {
  supabase: DbClient
  user: User
  groupId?: string
  personId?: string
  /** where the group stands on an overdue payment; set for group mutations */
  lapse?: Lapse
}

export interface OptionalAuthContext {
  supabase: DbClient
  user: User | null
}

// ============================================================================
// Config
// ============================================================================

export interface ActionConfig {
  /** Auto-extract org context from cookie and inject into Supabase header */
  withOrgContext?: boolean
  /** Require a linked persons row; ctx.personId is guaranteed when set */
  requirePerson?: boolean
  /**
   * This action changes the group's data. 'block' refuses it while the
   * group is read-only or locked for an overdue payment (Phase 28.3);
   * 'allow' lets it through with ctx.lapse set, for the few things that
   * stay open (billing contact, an emergency issue). Needs withOrgContext.
   */
  whenLapsed?: 'block' | 'allow'
  /** Zod schema for input validation (runs before auth) */
  schema?: z.ZodSchema
  /** Convert null handler result to this error message */
  nullError?: string
  /**
   * Paths to revalidate on success. Group features are given as feature
   * paths ('/budget'); see lib/utils/revalidate-targets for how they resolve.
   */
  revalidatePaths?: string[]
}

// ============================================================================
// Internal Helpers
// ============================================================================

class AuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthError'
  }
}

function validateInput<TInput>(schema: z.ZodSchema, rawInput: TInput): ActionResult<TInput> {
  const parsed = schema.safeParse(rawInput)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  }
  return { success: true, data: parsed.data as TInput }
}

function doRevalidate(paths: string[] | undefined): void {
  for (const target of resolveRevalidateTargets(paths)) {
    if (target.type) revalidatePath(target.path, target.type)
    else revalidatePath(target.path)
  }
}

/**
 * The database refuses a change that would take an add-on group past the
 * people its plan covers (Phase 28.4) with a message marked PEOPLE_LIMIT.
 * That sentence is written for the person, so it is passed on; any other
 * database message stays hidden.
 */
function peopleLimitMessage(error: unknown): string | null {
  const texts: unknown[] = []
  if (error && typeof error === 'object') {
    const e = error as Record<string, unknown>
    texts.push(e.message, e.technicalDetails, e.userMessage, e.details)
  }
  for (const text of texts) {
    if (typeof text !== 'string') continue
    const at = text.indexOf('PEOPLE_LIMIT: ')
    if (at >= 0) return text.slice(at + 'PEOPLE_LIMIT: '.length)
  }
  return null
}

function handleError<T>(error: unknown): ActionResult<T> {
  // Let Next.js dynamic-rendering bailouts propagate.
  if (error instanceof Error && error.message.startsWith('Dynamic server usage:')) {
    throw error
  }
  if (error instanceof AuthError) {
    return { success: false, error: error.message }
  }
  const limit = peopleLimitMessage(error)
  if (limit) return { success: false, error: limit }
  if (error instanceof UserFacingError) {
    return { success: false, error: error.message }
  }
  if (error instanceof DalError) {
    log.error(error, { code: error.code, ...error.context })
    return { success: false, error: error.userMessage }
  }
  // Log raw error server-side; never forward internal details to client.
  log.error(error)
  return { success: false, error: 'Operation failed' }
}

function buildResult<T>(data: T, nullError?: string): ActionResult<T> {
  if (nullError && data == null) {
    return { success: false, error: nullError }
  }
  return { success: true, data }
}

// ============================================================================
// Auth Resolution
// ============================================================================

/**
 * Where the group stands on an overdue payment. A fault here (the function
 * not deployed yet, a network error) counts as no lapse: billing must
 * never be the reason a group cannot work.
 */
async function readLapse(supabase: DbClient, groupId: string): Promise<Lapse> {
  try {
    const { data, error } = await (
      supabase as unknown as {
        rpc: (
          fn: string,
          args: Record<string, unknown>
        ) => Promise<{ data: unknown; error: unknown }>
      }
    ).rpc('group_lapse', { p_group_id: groupId })
    return parseLapse(error ? null : data)
  } catch {
    return parseLapse(null)
  }
}

async function resolveAuth(config: ActionConfig): Promise<ActionContext> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) throw new AuthError('Not authenticated')

  let groupId: string | undefined
  if (config.withOrgContext) {
    const { getCurrentOrgId } = await import('@/lib/auth/org-context')
    groupId = (await getCurrentOrgId(supabase)) ?? undefined
    if (!groupId) throw new AuthError('No organization selected')
  }

  let lapse: Lapse | undefined
  if (groupId && config.whenLapsed) {
    lapse = await readLapse(supabase, groupId)
    if (config.whenLapsed === 'block' && blocksChanges(lapse.stage)) {
      throw new AuthError(changesBlockedMessage(lapse.reason))
    }
  }

  const { data: personRow } = await supabase
    .from('persons')
    .select('id')
    .eq('auth_user_id', user.id)
    .maybeSingle()
  const personId = personRow?.id ?? undefined

  if (config.requirePerson && !personId) {
    throw new AuthError('No member record is linked to this account')
  }

  return { supabase, user, groupId, personId, lapse }
}

async function resolveOptionalAuth(): Promise<OptionalAuthContext> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return { supabase, user }
}

// ============================================================================
// Core Executors
// ============================================================================

/** Action WITH input */
export function executeAction<TInput, TOutput>(
  config: ActionConfig,
  handler: (ctx: ActionContext, input: TInput) => Promise<TOutput>
) {
  return async (rawInput: TInput): Promise<ActionResult<TOutput>> => {
    let input = rawInput
    if (config.schema) {
      const validated = validateInput(config.schema, rawInput)
      if (!validated.success) return { success: false, error: validated.error }
      input = validated.data!
    }

    try {
      const ctx = await resolveAuth(config)
      const data = await handler(ctx, input)
      doRevalidate(config.revalidatePaths)
      return buildResult(data, config.nullError)
    } catch (error) {
      return handleError<TOutput>(error)
    }
  }
}

/** Action WITHOUT input */
export function executeNoInputAction<TOutput>(
  config: ActionConfig,
  handler: (ctx: ActionContext) => Promise<TOutput>
) {
  return async (): Promise<ActionResult<TOutput>> => {
    try {
      const ctx = await resolveAuth(config)
      const data = await handler(ctx)
      doRevalidate(config.revalidatePaths)
      return buildResult(data, config.nullError)
    } catch (error) {
      return handleError<TOutput>(error)
    }
  }
}

/** Optional-auth action WITH input (user may be null) */
export function executeOptionalAuthAction<TInput, TOutput>(
  config: Pick<ActionConfig, 'schema' | 'nullError' | 'revalidatePaths'>,
  handler: (ctx: OptionalAuthContext, input: TInput) => Promise<TOutput>
) {
  return async (rawInput: TInput): Promise<ActionResult<TOutput>> => {
    let input = rawInput
    if (config.schema) {
      const validated = validateInput(config.schema, rawInput)
      if (!validated.success) return { success: false, error: validated.error }
      input = validated.data!
    }

    try {
      const ctx = await resolveOptionalAuth()
      const data = await handler(ctx, input)
      doRevalidate(config.revalidatePaths)
      return buildResult(data, config.nullError)
    } catch (error) {
      return handleError<TOutput>(error)
    }
  }
}

/** Optional-auth action WITHOUT input */
export function executeNoInputOptionalAuthAction<TOutput>(
  config: Pick<ActionConfig, 'nullError' | 'revalidatePaths'>,
  handler: (ctx: OptionalAuthContext) => Promise<TOutput>
) {
  return async (): Promise<ActionResult<TOutput>> => {
    try {
      const ctx = await resolveOptionalAuth()
      const data = await handler(ctx)
      doRevalidate(config.revalidatePaths)
      return buildResult(data, config.nullError)
    } catch (error) {
      return handleError<TOutput>(error)
    }
  }
}
