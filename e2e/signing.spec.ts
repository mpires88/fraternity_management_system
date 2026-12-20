/**
 * Phase 14 browser acceptance: housing contract packet → resident signs in
 * the UI → manager counter-signs → fully signed + audit trail.
 *
 * SAFETY: the dev DB holds the real roster. The fixture picks a facility
 * with ZERO current residents for the active term, assigns only the member
 * persona to a room there, and the spec HARD-FAILS before creating anything
 * if the form resolves any resident besides the persona. Everything created
 * is deleted in afterAll via the service role (fully-signed packages are
 * user-undeletable by design).
 *
 * Run: npx playwright test e2e/signing.spec.ts
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type Page, test } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const EMAIL_OFFICER = process.env.E2E_EMAIL ?? 'officer@test.com'
const EMAIL_MEMBER = 'member@test.com'
const PASSWORD = process.env.E2E_PASSWORD ?? 'password123'
// The test tenant's address code (organizations.code). 'tn-tc' is what the
// migration generates for "Test National" / "Test Chapter"; set E2E_ORG_CODE
// if the test tenant's code differs.
const BASE = `/${process.env.E2E_ORG_CODE ?? 'tn-tc'}/chapter`

function loadEnv(): { url: string; anonKey: string; serviceKey: string } {
  const content = readFileSync(path.resolve(process.cwd(), '.env.local'), 'utf-8')
  const get = (key: string) => content.match(new RegExp(`^${key}=(.+)$`, 'm'))?.[1]?.trim() ?? ''
  return {
    url: get('NEXT_PUBLIC_SUPABASE_URL'),
    anonKey: get('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    serviceKey: get('SUPABASE_SERVICE_ROLE_KEY'),
  }
}

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.fill('input[type="email"]', email)
  await page.fill('input[type="password"]', PASSWORD)
  await page.click('button[type="submit"]')
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15_000 })
}

const TEMPLATE = [
  'HOUSING LICENSE AGREEMENT ({{term_start}} — {{term_end}})',
  'Resident: {{tenant_name}}',
  'Rent: {{rent_amount}} per term. Deposit: {{security_deposit}}.',
  'E2E signing acceptance fixture — safe to delete.',
].join('\n')

test.describe('Phase 14: housing contract signing round trip', () => {
  test.describe.configure({ mode: 'serial' })

  let service: SupabaseClient
  let groupId: string
  let termId: string
  let termName: string
  let facilityName: string
  let memberPersonId: string
  let memberName: string
  let assignmentId: string
  let docTitle: string
  let fixtureReady = false

  test.beforeAll(async () => {
    const { url, anonKey, serviceKey } = loadEnv()
    service = createClient(url, serviceKey, { auth: { persistSession: false } })

    const { data: parent } = await service
      .from('parent_organizations')
      .select('id')
      .eq('slug', 'test-national')
      .single()
    const { data: org } = await service
      .from('organizations')
      .select('id')
      .eq('slug', 'test-chapter')
      .eq('parent_organization_id', parent!.id)
      .single()
    const { data: group } = await service
      .from('groups')
      .select('id, features')
      .eq('organization_id', org!.id)
      .eq('group_type', 'chapter')
      .single()
    groupId = group!.id

    // Sidebar flag for /housing
    const features = { ...((group!.features as Record<string, boolean>) ?? {}), house: true }
    await service.from('groups').update({ features }).eq('id', groupId)

    const { data: term } = await service
      .from('terms')
      .select('id, name')
      .eq('group_id', groupId)
      .eq('status', 'active')
      .single()
    termId = term!.id
    termName = term!.name

    // Member persona person id via a real login (auth uid → persons row)
    const memberAuth = createClient(url, anonKey, { auth: { persistSession: false } })
    const { data: signIn } = await memberAuth.auth.signInWithPassword({
      email: EMAIL_MEMBER,
      password: PASSWORD,
    })
    const { data: person } = await service
      .from('persons')
      .select('id, full_name')
      .eq('auth_user_id', signIn!.user!.id)
      .single()
    memberPersonId = person!.id
    memberName = person!.full_name

    // A facility with NO current residents this term — never touch one that
    // has real assignments
    const { data: facilities } = await service
      .from('facilities')
      .select('id, name, rooms(id)')
      .eq('organization_id', org!.id)
    for (const f of facilities ?? []) {
      const roomIds = ((f.rooms as Array<{ id: string }>) ?? []).map((r) => r.id)
      if (roomIds.length === 0) continue
      const { count } = await service
        .from('room_assignments')
        .select('id', { count: 'exact', head: true })
        .in('room_id', roomIds)
        .eq('term_id', termId)
        .or(`ends_on.is.null,ends_on.gte.${new Date().toLocaleDateString('en-CA')}`)
      if ((count ?? 0) === 0) {
        facilityName = f.name
        const { data: assignment } = await service
          .from('room_assignments')
          .insert({
            room_id: roomIds[0],
            member_id: memberPersonId,
            term_id: termId,
            starts_on: new Date().toLocaleDateString('en-CA'),
            notes: 'E2E signing fixture',
          })
          .select('id')
          .single()
        assignmentId = assignment!.id
        break
      }
    }

    docTitle = `Housing Contract — ${memberName} — ${termName}`
    fixtureReady = !!assignmentId
  })

  test.afterAll(async () => {
    if (!service) return
    const { data: docs } = await service
      .from('documents')
      .select('id')
      .eq('group_id', groupId)
      .eq('title', docTitle)
    for (const d of docs ?? []) {
      await service.from('document_packages').delete().eq('document_id', d.id)
      await service.from('documents').delete().eq('id', d.id)
    }
    if (assignmentId) await service.from('room_assignments').delete().eq('id', assignmentId)
    await service.from('notifications').delete().ilike('title', `%${docTitle}%`)
  })

  test('officer creates a contract packet for exactly the test resident', async ({ browser }) => {
    test.skip(!fixtureReady, 'No resident-free facility available in dev — cannot run safely')
    const page = await browser.newPage()
    await login(page, EMAIL_OFFICER)
    await page.goto(`${BASE}/housing`)
    // Cold Turbopack compile can transiently 404 the first hit — retry once
    if (
      await page
        .getByRole('heading', { name: '404' })
        .isVisible()
        .catch(() => false)
    ) {
      await page.reload()
    }

    await expect(page.getByRole('heading', { name: 'Housing contracts' })).toBeVisible({
      timeout: 15_000,
    })
    await page.getByLabel('Contract house').selectOption({ label: facilityName })
    await page.getByLabel('Contract term').selectOption({ label: termName })

    await expect(page.getByText('No contracts sent for this term yet')).toBeVisible({
      timeout: 10_000,
    })
    await page.getByRole('button', { name: 'Set up contracts' }).click()

    // THE guard: exactly one resident — the persona — or we go no further
    await expect(page.getByText('3. Rent for each resident (1)')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(memberName).first()).toBeVisible()

    await page.getByLabel('Contract wording').fill(TEMPLATE)
    await page.getByLabel('Payment due date').fill('2026-08-01')
    await page.getByLabel(`Rent for ${memberName}`).fill('$1,000')
    await page.getByText('Also add a room and board payment to Requirements').click() // uncheck

    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Send 1 contract' }).click()

    await expect(page.getByText('0 of 1 signed by everyone').first()).toBeVisible({
      timeout: 20_000,
    })
    await page.close()
  })

  test('resident signs from the document page', async ({ browser }) => {
    test.skip(!fixtureReady, 'fixture unavailable')
    const page = await browser.newPage()
    await login(page, EMAIL_MEMBER)
    await page.goto(`${BASE}/documents`)

    await page
      .getByRole('link', { name: new RegExp(docTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
      .first()
      .click()
    await page.waitForURL(/\/documents\/[0-9a-f-]+/, { timeout: 30_000 })
    await expect(page.getByText('Your signature has been requested')).toBeVisible({
      timeout: 15_000,
    })
    // The rendered contract (with the resident's own data) is on the page
    await expect(page.getByText('HOUSING LICENSE AGREEMENT', { exact: false })).toBeVisible()

    await page.getByRole('button', { name: 'Sign Document' }).click()
    await expect(page.getByRole('dialog')).toContainText('IP address')
    await page.getByRole('button', { name: 'I Agree — Sign' }).click()

    await expect(page.getByText('You signed this document')).toBeVisible({ timeout: 20_000 })
    await page.close()
  })

  test('manager counter-signs; package fully signed; audit trail renders', async ({ browser }) => {
    test.skip(!fixtureReady, 'fixture unavailable')
    const page = await browser.newPage()
    await login(page, EMAIL_OFFICER)
    await page.goto(`${BASE}/documents`)

    await page
      .getByRole('link', { name: new RegExp(docTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
      .first()
      .click()
    await page.waitForURL(/\/documents\/[0-9a-f-]+/, { timeout: 30_000 })
    await page.getByRole('button', { name: 'Sign Document' }).click()
    await page.getByRole('button', { name: 'I Agree — Sign' }).click()

    // The counter-signer completes the package: the signer view collapses
    // and the badge flips straight to Fully Signed
    await expect(page.getByText('Fully Signed').first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('2/2 signed')).toBeVisible()

    await page.getByText('Signature Audit Trail').click()
    const audit = page.locator('table')
    await expect(audit).toContainText(memberName)
    await expect(audit).toContainText('manager')
    await expect(audit.getByText('signed').first()).toBeVisible()
    await page.close()
  })

  test('contracts panel rolls up 1/1 fully signed', async ({ browser }) => {
    test.skip(!fixtureReady, 'fixture unavailable')
    const page = await browser.newPage()
    await login(page, EMAIL_OFFICER)
    await page.goto(`${BASE}/housing`)

    await page.getByLabel('Contract house').selectOption({ label: facilityName })
    await page.getByLabel('Contract term').selectOption({ label: termName })
    await expect(page.getByText('1 of 1 signed by everyone').first()).toBeVisible({
      timeout: 15_000,
    })
    await page.close()
  })
})
