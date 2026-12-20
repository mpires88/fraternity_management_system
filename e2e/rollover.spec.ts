/**
 * Phase 15 browser check — NON-DESTRUCTIVE by design.
 *
 * The full Fall→Spring acceptance run ends every real officer's position
 * assignment and switches the active term, which must not happen on the
 * shared dev DB outside a sanctioned window. This spec verifies the wizard
 * UI: the checklist renders and computes, the elections check-off works,
 * and the turnover form opens and cancels — nothing is submitted.
 *
 * Run: npx playwright test e2e/rollover.spec.ts
 */
import { expect, type Page, test } from '@playwright/test'

const EMAIL = process.env.E2E_EMAIL ?? 'officer@test.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'password123'
// The test tenant's address code (organizations.code). 'tn-tc' is what the
// migration generates for "Test National" / "Test Chapter"; set E2E_ORG_CODE
// if the test tenant's code differs.
const BASE = `/${process.env.E2E_ORG_CODE ?? 'tn-tc'}/chapter`

async function login(page: Page) {
  await page.goto('/login')
  await page.fill('input[type="email"]', EMAIL)
  await page.fill('input[type="password"]', PASSWORD)
  await page.click('button[type="submit"]')
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15_000 })
}

test.describe('Phase 15: rollover wizard (read-only)', () => {
  test('checklist renders, computes, and the manual check-off works', async ({ page }) => {
    await login(page)
    await page.goto(`${BASE}/admin`)

    await page.getByRole('button', { name: 'New term rollover' }).click()
    await expect(page.getByRole('heading', { name: 'New term rollover' })).toBeVisible({
      timeout: 15_000,
    })

    // All seven steps present, in order
    for (const label of [
      'Officer elections held',
      'Create the next term',
      'Position turnover',
      'Activate the next term',
      'Clone requirements',
      'Purge recruitment feedback',
      'Open the budget cycle',
    ]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible()
    }

    // Progress counter reflects computed statuses
    const counter = page.getByText(/\d+ of 7 done/)
    await expect(counter).toBeVisible()
    const before = Number.parseInt((await counter.innerText()).match(/^(\d+)/)?.[1] ?? '0', 10)

    // Elections is a stateless manual check-off — ticking it moves the count
    await page.getByLabel('Mark "Officer elections held" as done').check()
    await expect(page.getByText(`${before + 1} of 7 done`)).toBeVisible()

    // If a next term exists, the turnover form opens with positions and
    // members — open it, verify, and CANCEL (never submit here)
    const assignBtn = page.getByRole('button', { name: 'Choose the new officers' })
    if (await assignBtn.isVisible().catch(() => false)) {
      await assignBtn.click()
      await expect(page.getByText('Pick who takes each position')).toBeVisible()
      expect(await page.locator('select[id^="turnover-"]').count()).toBeGreaterThan(0)
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(page.getByText('Pick who takes each position')).not.toBeVisible()
    }
  })
})
