import { describe, expect, it } from 'vitest'
import { applyPlanFeatures, leftOutByPlan, pageLeftOutByPlan } from './plan-features'

const on = { members: true, events: true, issues: true, house: true, budget: false, tasks: true }

describe('plan features', () => {
  it('leaves a group alone when it is not held to a plan', () => {
    expect(applyPlanFeatures(on, null)).toEqual(on)
    expect(leftOutByPlan('events', null)).toBe(false)
    expect(pageLeftOutByPlan('events', null)).toBeNull()
  })

  it('hides what the plan leaves out and never switches anything on', () => {
    const got = applyPlanFeatures(on, ['members', 'issues', 'budget'])
    expect(got).toMatchObject({ members: true, issues: true, events: false, house: false })
    expect(got.budget).toBe(false) // in the plan, but the group has it off
    expect(got.tasks).toBe(true) // not something a plan governs
    expect(on.events).toBe(true) // the group's own choice is untouched
  })

  it('knows which pages a plan leaves out', () => {
    const plan = ['members', 'issues']
    expect(pageLeftOutByPlan('housing/chores', plan)).toBe('Housing')
    expect(pageLeftOutByPlan('reimbursements', plan)).toBe('Budget & Reimbursements')
    expect(pageLeftOutByPlan('issues/123', plan)).toBeNull()
    expect(pageLeftOutByPlan('officers', plan)).toBeNull()
    expect(pageLeftOutByPlan('dashboard', plan)).toBeNull()
    expect(pageLeftOutByPlan('admin', plan)).toBeNull()
    expect(pageLeftOutByPlan('', plan)).toBeNull()
  })
})
