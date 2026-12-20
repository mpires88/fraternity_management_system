import { describe, expect, it } from 'vitest'
import {
  approveReimbursementDal,
  sendBackReimbursementDal,
  setReimbursementAllocationsDal,
} from '@/dal/reimbursements'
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
    expect(call.payload).toMatchObject({
      status: 'approved',
      approved_by: 'person-1',
      return_note: null,
    })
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
})

describe('sendBackReimbursementDal', () => {
  it('only sends back a request that is approved and unpaid, with the reason', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: [{ id: 'r1' }], error: null })

    const result = await sendBackReimbursementDal(db.client, 'r1', 'Wrong line')

    expect(result).toEqual({ success: true })
    const [call] = db.callsTo('reimbursements', 'update')
    expect(call.filters).toContainEqual(['eq', 'id', 'r1'])
    expect(call.filters).toContainEqual(['eq', 'status', 'approved'])
    expect(call.payload).toMatchObject({
      status: 'submitted',
      approved_by: null,
      return_note: 'Wrong line',
    })
  })

  it('reports failure when no row changed', async () => {
    const db = createFakeDb()
    db.reply('reimbursements', 'update', { data: [], error: null })

    expect((await sendBackReimbursementDal(db.client, 'r1', 'x')).success).toBe(false)
  })
})

describe('setReimbursementAllocationsDal', () => {
  it('hands the whole split to the database function', async () => {
    const db = createFakeDb()
    db.reply('set_reimbursement_allocations', 'rpc', { data: null, error: null })
    const split = [
      { line_item_id: 'l1', amount: 120 },
      { line_item_id: 'l2', amount: 66.42 },
    ]

    expect(await setReimbursementAllocationsDal(db.client, 'r1', split)).toEqual({ success: true })
    const [call] = db.callsTo('set_reimbursement_allocations', 'rpc')
    expect(call.payload).toEqual({ p_reimbursement_id: 'r1', p_allocations: split })
  })

  it("surfaces the database function's refusal", async () => {
    const db = createFakeDb()
    db.reply('set_reimbursement_allocations', 'rpc', {
      data: null,
      error: { message: 'The split must add up to the full amount of the request' },
    })

    expect(await setReimbursementAllocationsDal(db.client, 'r1', [])).toEqual({
      success: false,
      error: 'The split must add up to the full amount of the request',
    })
  })
})
