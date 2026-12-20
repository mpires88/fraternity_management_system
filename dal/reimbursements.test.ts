import { describe, expect, it } from 'vitest'
import { approveReimbursementDal, setReimbursementLineItemDal } from '@/dal/reimbursements'
import { createFakeDb } from '@/test/fake-db'

describe('approveReimbursementDal', () => {
  it('only approves a request that is still submitted', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: [{ id: 'r1' }], error: null })

    const result = await approveReimbursementDal(db.client, 'r1', 'person-1')

    expect(result).toEqual({ success: true })
    const [call] = db.callsTo('reimbursements', 'update')
    expect(call.filters).toContainEqual(['eq', 'id', 'r1'])
    expect(call.filters).toContainEqual(['eq', 'status', 'submitted'])
    expect(call.payload).toMatchObject({ status: 'approved', approved_by: 'person-1' })
  })

  it('reports failure when no row changed (RLS or a lost race)', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: [], error: null })

    const result = await approveReimbursementDal(db.client, 'r1', 'person-1')

    expect(result.success).toBe(false)
  })

  it('surfaces a database error', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: null, error: { message: 'boom' } })

    expect(await approveReimbursementDal(db.client, 'r1', 'person-1')).toEqual({
      success: false,
      error: 'boom',
    })
  })

  it('leaves the line item alone unless one is passed', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: [{ id: 'r1' }], error: null })

    await approveReimbursementDal(db.client, 'r1', 'person-1')
    await approveReimbursementDal(db.client, 'r1', 'person-1', null)

    const [first, second] = db.callsTo('reimbursements', 'update')
    expect(first.payload).not.toHaveProperty('line_item_id')
    expect(second.payload).toHaveProperty('line_item_id', null)
  })
})

describe('setReimbursementLineItemDal', () => {
  it('only touches a request that is approved or already paid', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: [{ id: 'r1' }], error: null })

    const result = await setReimbursementLineItemDal(db.client, 'r1', 'line-1')

    expect(result).toEqual({ success: true })
    const [call] = db.callsTo('reimbursements', 'update')
    expect(call.filters).toContainEqual(['eq', 'id', 'r1'])
    expect(call.filters).toContainEqual(['in', 'status', ['approved', 'reimbursed', 'credited']])
    expect(call.payload).toMatchObject({ line_item_id: 'line-1' })
    expect(call.payload).not.toHaveProperty('status')
  })

  it('reports failure when no row changed', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: [], error: null })

    expect((await setReimbursementLineItemDal(db.client, 'r1', null)).success).toBe(false)
  })
})
