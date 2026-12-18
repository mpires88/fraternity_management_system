import { describe, expect, it } from 'vitest'
import { zonedDateTimeToIso, zonedDayEndIso } from '@/lib/utils/dates'
import { createRecruitmentEventSchema, updateEventSchema } from './recruitment'
import { createRequirementSchema, updateRequirementSchema } from './requirement'

// A zone-less string is stored as UTC by Postgres (7 PM became 2 PM in EST), so
// the schemas only accept instants that carry a zone.
const TERM = '00000000-0000-4000-8000-000000000001'
const ID = '00000000-0000-4000-8000-000000000002'

describe('date-time inputs must carry a time zone', () => {
  it('rejects a naive datetime-local string for an event', () => {
    const r = createRecruitmentEventSchema.safeParse({
      title: 'Smoker',
      starts_at: '2026-12-17T19:00',
    })
    expect(r.success).toBe(false)
  })

  it('accepts what the browser now sends, and explicit offsets', () => {
    expect(
      createRecruitmentEventSchema.safeParse({
        title: 'Smoker',
        starts_at: zonedDateTimeToIso('2026-12-17T19:00', 'America/New_York'),
        ends_at: zonedDateTimeToIso('2026-12-17T21:30', 'America/New_York'),
      }).success
    ).toBe(true)
    expect(
      updateEventSchema.safeParse({ id: ID, starts_at: '2026-12-17T19:00:00-05:00' }).success
    ).toBe(true)
    expect(updateEventSchema.safeParse({ id: ID, ends_at: null }).success).toBe(true)
  })

  it('rejects a bare date for a requirement deadline', () => {
    const base = { title: 'Dues', kind: 'task', assign_to: 'all_active', term_id: TERM }
    expect(createRequirementSchema.safeParse({ ...base, due_at: '2026-12-17' }).success).toBe(false)
    expect(
      createRequirementSchema.safeParse({
        ...base,
        due_at: zonedDayEndIso('2026-12-17', 'America/New_York'),
      }).success
    ).toBe(true)
    expect(updateRequirementSchema.safeParse({ id: ID, occurs_at: '2026-12-17' }).success).toBe(
      false
    )
  })
})
