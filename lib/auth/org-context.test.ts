import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeDb } from '@/test/fake-db'

const state = vi.hoisted(() => ({ cookie: null as string | null }))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'currentOrgId' && state.cookie ? { value: state.cookie } : undefined,
  }),
}))

import { assertPlatformAdmin, getCurrentOrgId, isPlatformAdmin } from './org-context'

describe('getCurrentOrgId (17.9)', () => {
  beforeEach(() => {
    state.cookie = 'group-1'
  })

  it('returns the cookie group when the database says the person belongs to it', async () => {
    const db = createFakeDb()
    db.reply('get_my_group_ids', 'rpc', { data: ['group-0', 'group-1'], error: null })
    expect(await getCurrentOrgId(db.client)).toBe('group-1')
  })

  it('rejects a group the person does not belong to (ended or expelled membership)', async () => {
    const db = createFakeDb()
    db.reply('get_my_group_ids', 'rpc', { data: ['group-0'], error: null })
    expect(await getCurrentOrgId(db.client)).toBeNull()
  })

  it('rejects when the lookup fails', async () => {
    const db = createFakeDb()
    db.reply('get_my_group_ids', 'rpc', { data: null, error: { message: 'boom' } })
    expect(await getCurrentOrgId(db.client)).toBeNull()
  })

  it('returns null with no cookie, without asking the database', async () => {
    state.cookie = null
    const db = createFakeDb()
    expect(await getCurrentOrgId(db.client)).toBeNull()
    expect(db.calls).toHaveLength(0)
  })
})

describe('platform admin checks (17.9)', () => {
  it('both read the same database function', async () => {
    const yes = createFakeDb()
    yes.reply('is_platform_admin', 'rpc', { data: true, error: null })
    yes.reply('is_platform_admin', 'rpc', { data: true, error: null })
    expect(await isPlatformAdmin(yes.client)).toBe(true)
    await expect(assertPlatformAdmin(yes.client)).resolves.toBeUndefined()

    const no = createFakeDb()
    no.reply('is_platform_admin', 'rpc', { data: false, error: null })
    no.reply('is_platform_admin', 'rpc', { data: null, error: { message: 'boom' } })
    expect(await isPlatformAdmin(no.client)).toBe(false)
    await expect(assertPlatformAdmin(no.client)).rejects.toThrow(/platform admins/)
  })
})
