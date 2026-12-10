import { describe, expect, it } from 'vitest'
import { createFakeDb } from '@/test/fake-db'
import { assertGroupAdmin } from './assert-group-admin'

describe('assertGroupAdmin', () => {
  it('passes for an admin of the group', async () => {
    const db = createFakeDb()
    db.reply('get_my_admin_group_ids', 'rpc', { data: ['g1', 'g2'], error: null })
    await expect(assertGroupAdmin(db.client, 'g2')).resolves.toBeUndefined()
  })

  it('refuses an admin of a different group', async () => {
    const db = createFakeDb()
    db.reply('get_my_admin_group_ids', 'rpc', { data: ['g1'], error: null })
    await expect(assertGroupAdmin(db.client, 'g2', 'No')).rejects.toThrow('No')
  })

  it('refuses when the lookup returns nothing', async () => {
    const db = createFakeDb()
    db.reply('get_my_admin_group_ids', 'rpc', { data: null, error: null })
    await expect(assertGroupAdmin(db.client, 'g1')).rejects.toThrow('Only group admins')
  })
})
