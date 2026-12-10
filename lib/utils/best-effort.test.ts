import { afterEach, describe, expect, it, vi } from 'vitest'
import { bestEffort } from './best-effort'

describe('bestEffort', () => {
  afterEach(() => vi.restoreAllMocks())

  it('runs the side effect', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    await bestEffort('notify', fn)
    expect(fn).toHaveBeenCalledOnce()
  })

  it('never throws, and logs the failure with its label', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(
      bestEffort('notify:issue-assigned', async () => {
        throw new Error('RLS rejected insert')
      })
    ).resolves.toBeUndefined()
    const logged = spy.mock.calls.flat().join(' ')
    expect(logged).toContain('RLS rejected insert')
    expect(logged).toContain('notify:issue-assigned')
  })
})
