import { describe, expect, it } from 'vitest'
import { approveBudgetDal, ratifyBudgetDal } from '@/dal/budgets'
import { createFakeDb } from '@/test/fake-db'

describe('approveBudgetDal', () => {
  it('approves only from in_review and fails on a no-op', async () => {
    const db = createFakeDb()
    db.reply('budgets', 'update', { data: [{ id: 'b1' }], error: null })
    db.reply('budgets', 'update', { data: [], error: null })

    expect(await approveBudgetDal(db.client, 'b1', 'p1')).toEqual({ success: true })
    expect((await approveBudgetDal(db.client, 'b1', 'p1')).success).toBe(false)
    expect(db.callsTo('budgets', 'update')[0].filters).toContainEqual(['eq', 'status', 'in_review'])
  })
})

describe('ratifyBudgetDal', () => {
  it('ratifies from approved by default', async () => {
    const db = createFakeDb()
    db.reply('budgets', 'update', { data: [{ id: 'b1' }], error: null })

    await ratifyBudgetDal(db.client, 'b1')

    expect(db.calls[0].filters).toContainEqual(['eq', 'status', 'approved'])
    expect(db.calls[0].payload).toMatchObject({ status: 'ratified' })
  })

  it('ratifies from in_review when the poll itself is the approval', async () => {
    const db = createFakeDb()
    db.reply('budgets', 'update', { data: [{ id: 'b1' }], error: null })

    await ratifyBudgetDal(db.client, 'b1', 'in_review')

    expect(db.calls[0].filters).toContainEqual(['eq', 'status', 'in_review'])
  })

  it('fails when the budget is not in the expected state', async () => {
    const db = createFakeDb()
    db.reply('budgets', 'update', { data: [], error: null })

    expect((await ratifyBudgetDal(db.client, 'b1')).success).toBe(false)
  })
})
