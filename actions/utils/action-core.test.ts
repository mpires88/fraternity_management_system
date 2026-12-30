import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { DalError, UserFacingError } from '@/lib/errors'
import { createFakeDb } from '@/test/fake-db'

const state = vi.hoisted(() => ({
  db: null as ReturnType<typeof import('@/test/fake-db').createFakeDb> | null,
  groupId: 'group-1' as string | null,
}))
const revalidatePath = vi.hoisted(() => vi.fn())

vi.mock('next/cache', () => ({ revalidatePath }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => state.db?.client,
}))
vi.mock('@/lib/auth/org-context', () => ({
  getCurrentOrgId: async () => state.groupId,
}))

import { executeAction, executeNoInputAction } from './action-core'

function signedIn(options: { person?: boolean } = {}) {
  const db = createFakeDb()
  if (options.person !== false) {
    db.reply('persons', 'select', { data: [{ id: 'person-1' }], error: null })
  }
  state.db = db
  return db
}

beforeEach(() => {
  state.groupId = 'group-1'
  revalidatePath.mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('authentication', () => {
  it('rejects a signed-out caller before the handler runs', async () => {
    state.db = createFakeDb({ user: null })
    const handler = vi.fn()

    const result = await executeNoInputAction({}, handler)()

    expect(result).toEqual({ success: false, error: 'Not authenticated' })
    expect(handler).not.toHaveBeenCalled()
  })

  it('rejects an account with no linked member record when one is required', async () => {
    signedIn({ person: false })
    const handler = vi.fn()

    const result = await executeNoInputAction({ requirePerson: true }, handler)()

    expect(result.success).toBe(false)
    expect(handler).not.toHaveBeenCalled()
  })

  it('rejects a group-scoped action when no valid group is selected', async () => {
    signedIn()
    state.groupId = null
    const handler = vi.fn()

    const result = await executeNoInputAction({ withOrgContext: true }, handler)()

    expect(result).toEqual({ success: false, error: 'No organization selected' })
    expect(handler).not.toHaveBeenCalled()
  })

  it('passes user, person and group to the handler', async () => {
    signedIn()
    const handler = vi.fn().mockResolvedValue('ok')

    await executeNoInputAction({ withOrgContext: true, requirePerson: true }, handler)()

    expect(handler.mock.calls[0][0]).toMatchObject({
      user: { id: 'auth-user-1' },
      personId: 'person-1',
      groupId: 'group-1',
    })
  })
})

describe('validation', () => {
  const schema = z.object({ title: z.string().min(1, 'Title is required') })

  it('returns the first validation message and never authenticates', async () => {
    const db = signedIn()
    const handler = vi.fn()

    const result = await executeAction({ schema }, handler)({ title: '' })

    expect(result).toEqual({ success: false, error: 'Title is required' })
    expect(handler).not.toHaveBeenCalled()
    expect(db.calls).toHaveLength(0)
  })

  it('hands the parsed input to the handler', async () => {
    signedIn()
    const handler = vi.fn().mockResolvedValue(null)

    await executeAction({ schema }, handler)({ title: 'Dues', extra: 'dropped' } as never)

    expect(handler.mock.calls[0][1]).toEqual({ title: 'Dues' })
  })
})

describe('results', () => {
  it('wraps the handler result', async () => {
    signedIn()
    expect(await executeNoInputAction({}, async () => ({ id: 'x' }))()).toEqual({
      success: true,
      data: { id: 'x' },
    })
  })

  it('turns a null result into the configured error for queries', async () => {
    signedIn()
    const result = await executeNoInputAction({ nullError: 'Member not found' }, async () => null)()
    expect(result).toEqual({ success: false, error: 'Member not found' })
  })

  it('allows a null result when no null error is configured', async () => {
    signedIn()
    expect((await executeNoInputAction({}, async () => null)()).success).toBe(true)
  })
})

describe('errors', () => {
  it('shows a UserFacingError message as written', async () => {
    signedIn()
    const result = await executeNoInputAction({}, async () => {
      throw new UserFacingError('Budget is not in review')
    })()
    expect(result).toEqual({ success: false, error: 'Budget is not in review' })
  })

  it('shows only the user message of a DalError', async () => {
    signedIn()
    const result = await executeNoInputAction({}, async () => {
      throw new DalError({
        code: 'DATABASE_ERROR',
        userMessage: 'Could not save',
        technicalDetails: 'relation "secret_table" does not exist',
      })
    })()
    expect(result).toEqual({ success: false, error: 'Could not save' })
  })

  it('never leaks an unexpected error to the client', async () => {
    signedIn()
    const result = await executeNoInputAction({}, async () => {
      throw new Error('connection string postgres://user:pw@host')
    })()
    expect(result).toEqual({ success: false, error: 'Operation failed' })
  })

  it('lets Next.js dynamic-rendering bailouts propagate', async () => {
    signedIn()
    await expect(
      executeNoInputAction({}, async () => {
        throw new Error('Dynamic server usage: cookies')
      })()
    ).rejects.toThrow('Dynamic server usage')
  })
})

describe('revalidation', () => {
  it('revalidates the group layout after a successful group mutation', async () => {
    signedIn()
    await executeNoInputAction({ revalidatePaths: ['/budget'] }, async () => 'ok')()
    expect(revalidatePath).toHaveBeenCalledWith('/(app)/[code]/[group]', 'layout')
  })

  it('does not revalidate when the handler fails', async () => {
    signedIn()
    await executeNoInputAction({ revalidatePaths: ['/budget'] }, async () => {
      throw new UserFacingError('nope')
    })()
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe('an overdue subscription payment', () => {
  const lapsed = (stage: string) => ({ data: { stage, past_due_since: '2027-03-01' }, error: null })

  it('refuses a group change while the group is read-only', async () => {
    const db = signedIn()
    db.reply('group_lapse', 'rpc', lapsed('read_only'))
    const handler = vi.fn()

    const result = await executeNoInputAction(
      { withOrgContext: true, whenLapsed: 'block' },
      handler
    )()

    expect(result.success).toBe(false)
    expect(result.error).toMatch(/overdue/)
    expect(handler).not.toHaveBeenCalled()
  })

  it('refuses a group change while the group is locked', async () => {
    const db = signedIn()
    db.reply('group_lapse', 'rpc', lapsed('locked'))
    const handler = vi.fn()

    const result = await executeNoInputAction(
      { withOrgContext: true, whenLapsed: 'block' },
      handler
    )()

    expect(result.success).toBe(false)
    expect(handler).not.toHaveBeenCalled()
  })

  it('lets a change through during the warning', async () => {
    const db = signedIn()
    db.reply('group_lapse', 'rpc', lapsed('warning'))
    const handler = vi.fn().mockResolvedValue('ok')

    const result = await executeNoInputAction(
      { withOrgContext: true, whenLapsed: 'block' },
      handler
    )()

    expect(result).toEqual({ success: true, data: 'ok' })
  })

  it('hands the stage to an action that stays open', async () => {
    const db = signedIn()
    db.reply('group_lapse', 'rpc', lapsed('locked'))
    const handler = vi.fn().mockResolvedValue('ok')

    const result = await executeNoInputAction(
      { withOrgContext: true, whenLapsed: 'allow' },
      handler
    )()

    expect(result.success).toBe(true)
    expect(handler.mock.calls[0][0].lapse.stage).toBe('locked')
  })

  it('never blocks when the check itself fails', async () => {
    const db = signedIn()
    db.reply('group_lapse', 'rpc', { data: null, error: { message: 'function does not exist' } })
    const handler = vi.fn().mockResolvedValue('ok')

    const result = await executeNoInputAction(
      { withOrgContext: true, whenLapsed: 'block' },
      handler
    )()

    expect(result).toEqual({ success: true, data: 'ok' })
  })

  it('does not ask for an action that only reads', async () => {
    const db = signedIn()
    const handler = vi.fn().mockResolvedValue('ok')

    await executeNoInputAction({ withOrgContext: true }, handler)()

    expect(db.calls.some((c) => c.operation === 'rpc')).toBe(false)
  })
})

describe('the limit on people', () => {
  it('passes on the database sentence, without its marker', async () => {
    signedIn()
    const handler = vi.fn().mockRejectedValue({
      message: "PEOPLE_LIMIT: This group's plan covers 15 people, and this would make 16.",
    })

    const result = await executeNoInputAction({}, handler)()

    expect(result).toEqual({
      success: false,
      error: "This group's plan covers 15 people, and this would make 16.",
    })
  })

  it('still hides any other database message', async () => {
    signedIn()
    const handler = vi.fn().mockRejectedValue({ message: 'relation "x" does not exist' })

    const result = await executeNoInputAction({}, handler)()

    expect(result).toEqual({ success: false, error: 'Operation failed' })
  })
})
