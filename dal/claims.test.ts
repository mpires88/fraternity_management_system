import { describe, expect, it } from 'vitest'
import { linkPersonToAuthUserDal } from '@/dal/claims'
import { createFakeDb } from '@/test/fake-db'

describe('linkPersonToAuthUserDal', () => {
  it('links only a person record that is still unclaimed', async () => {
    const db = createFakeDb()
    db.reply('persons', 'update', { data: [{ id: 'p1' }], error: null })

    expect(await linkPersonToAuthUserDal(db.client, 'p1', 'auth-1')).toBe(true)
    expect(db.calls[0].filters).toContainEqual(['is', 'auth_user_id', null])
    expect(db.calls[0].payload).toEqual({ auth_user_id: 'auth-1' })
  })

  it('returns false when a concurrent claim won', async () => {
    const db = createFakeDb()
    db.reply('persons', 'update', { data: [], error: null })
    expect(await linkPersonToAuthUserDal(db.client, 'p1', 'auth-1')).toBe(false)
  })

  it('returns false on a database error', async () => {
    const db = createFakeDb()
    db.reply('persons', 'update', { data: null, error: { message: 'boom' } })
    expect(await linkPersonToAuthUserDal(db.client, 'p1', 'auth-1')).toBe(false)
  })
})
