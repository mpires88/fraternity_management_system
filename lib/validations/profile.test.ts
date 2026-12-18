import { describe, expect, it } from 'vitest'
import { updateProfileSchema } from './profile'

describe('personal time zone (19.3)', () => {
  it('accepts an IANA zone, and null to follow the device', () => {
    expect(updateProfileSchema.safeParse({ time_zone: 'America/Los_Angeles' }).success).toBe(true)
    expect(updateProfileSchema.safeParse({ time_zone: null }).success).toBe(true)
    expect(updateProfileSchema.safeParse({}).success).toBe(true)
  })

  it('rejects a zone the runtime does not know', () => {
    expect(updateProfileSchema.safeParse({ time_zone: 'Mars/Base' }).success).toBe(false)
    expect(updateProfileSchema.safeParse({ time_zone: '' }).success).toBe(false)
  })
})
