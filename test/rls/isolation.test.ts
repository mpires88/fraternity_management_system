/**
 * RLS persona suite — proves row-level security against the local Docker DB by
 * acting as the three DEV.md personas (all password123):
 *   officer@test.com  — full-access membership
 *   member@test.com   — plain membership
 *   outsider@test.com — valid login, no membership
 *
 * Read-only by design: every write attempted here is one RLS must REJECT.
 * Extend this file as new tables land (PLAN.md task 8.8).
 */
import { createHash } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const PASSWORD = 'password123'

function anonClient(): SupabaseClient {
  return createClient(url, anonKey, { auth: { persistSession: false } })
}

async function login(email: string): Promise<SupabaseClient> {
  const client = anonClient()
  const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD })
  if (error) throw new Error(`Login failed for ${email}: ${error.message}`)
  return client
}

let officer: SupabaseClient
let member: SupabaseClient
let outsider: SupabaseClient
let anon: SupabaseClient

beforeAll(async () => {
  ;[officer, member, outsider] = await Promise.all([
    login('officer@test.com'),
    login('member@test.com'),
    login('outsider@test.com'),
  ])
  anon = anonClient()
})

describe('anonymous', () => {
  it('cannot read claim tokens (8.0)', async () => {
    const { data } = await anon.from('claim_tokens').select('token, email')
    expect(data ?? []).toHaveLength(0)
  })

  it('cannot read persons', async () => {
    const { data } = await anon.from('persons').select('id')
    expect(data ?? []).toHaveLength(0)
  })

  it('cannot read group memberships', async () => {
    const { data } = await anon.from('group_memberships').select('id')
    expect(data ?? []).toHaveLength(0)
  })
})

describe('outsider (no membership)', () => {
  it('sees no groups', async () => {
    const { data } = await outsider.from('groups').select('id')
    expect(data ?? []).toHaveLength(0)
  })

  it('sees no requirements', async () => {
    const { data } = await outsider.from('requirements').select('id')
    expect(data ?? []).toHaveLength(0)
  })

  it('sees no persons except (at most) themself', async () => {
    const { data } = await outsider.from('persons').select('id, auth_user_id')
    const { data: auth } = await outsider.auth.getUser()
    for (const row of data ?? []) {
      expect(row.auth_user_id).toBe(auth.user?.id)
    }
  })

  it('sees no claim tokens', async () => {
    const { data } = await outsider.from('claim_tokens').select('token')
    expect(data ?? []).toHaveLength(0)
  })
})

describe('plain member', () => {
  it('is not a group admin', async () => {
    const { data } = await member.rpc('get_my_admin_group_ids')
    expect(data ?? []).toHaveLength(0)
  })

  it('cannot delete a role type (8.9 config hardening)', async () => {
    const { data: roleTypes } = await member.from('role_types').select('id').limit(1)
    expect(roleTypes?.length).toBe(1)
    const { data: deleted } = await member
      .from('role_types')
      .delete()
      .eq('id', roleTypes![0].id)
      .select('id')
    expect(deleted ?? []).toHaveLength(0)
  })

  it('cannot update a position (8.9 config hardening)', async () => {
    const { data: updated } = await member
      .from('positions')
      .update({ title: 'RLS test should not land' })
      .neq('id', '00000000-0000-0000-0000-000000000000')
      .select('id')
    expect(updated ?? []).toHaveLength(0)
  })

  it('cannot insert a notification for a person outside the group (8.9 binding)', async () => {
    const { data: myGroups } = await member.rpc('get_my_group_ids')
    expect(myGroups?.length).toBeGreaterThan(0)
    // outsider has a persons row but no membership anywhere
    const { data: outsiderAuth } = await outsider.auth.getUser()
    const { data: outsiderPerson } = await outsider
      .from('persons')
      .select('id')
      .eq('auth_user_id', outsiderAuth.user!.id)
      .single()
    const { error } = await member.from('notifications').insert({
      person_id: outsiderPerson!.id,
      group_id: myGroups![0],
      type: 'due_soon',
      title: 'RLS test — must be rejected',
    })
    expect(error).not.toBeNull()
  })

  it("cannot update someone else's assignment", async () => {
    const { data: auth } = await member.auth.getUser()
    const { data: me } = await member
      .from('persons')
      .select('id')
      .eq('auth_user_id', auth.user!.id)
      .single()
    const { data: updated } = await member
      .from('requirement_assignments')
      .update({ status: 'complete' })
      .neq('person_id', me!.id)
      .select('id')
    expect(updated ?? []).toHaveLength(0)
  })

  it('cannot read claim tokens (admin-only)', async () => {
    const { data } = await member.from('claim_tokens').select('token')
    expect(data ?? []).toHaveLength(0)
  })

  it('cannot list, join, or prune platform admins (16.3)', async () => {
    // A non-admin sees at most their own (non-)membership row
    const { data: rows } = await member.from('platform_admins').select('id')
    expect(rows ?? []).toHaveLength(0)
    // …cannot appoint themselves
    const { data: auth } = await member.auth.getUser()
    const { error: insertErr } = await member
      .from('platform_admins')
      .insert({ id: auth.user!.id, email: 'member@test.com' })
    expect(insertErr).not.toBeNull()
    // …and cannot delete admins (0 rows — RLS filters them out of sight)
    const { data: deleted } = await member
      .from('platform_admins')
      .delete()
      .neq('id', auth.user!.id)
      .select('id')
    expect(deleted ?? []).toHaveLength(0)
  })

  it('can read but not write platform settings (16.1)', async () => {
    // Any authenticated user reads the platform defaults
    const { data, error: readErr } = await member.from('platform_settings').select('product_name')
    expect(readErr).toBeNull()
    expect(data).toHaveLength(1)
    // …but only platform admins write
    const { data: updated } = await member
      .from('platform_settings')
      .update({ product_name: 'RLS test — must be rejected' })
      .eq('id', true)
      .select('id')
    expect(updated ?? []).toHaveLength(0)
    // …and the singleton guard blocks a second row regardless of role
    const { error: insertErr } = await member
      .from('platform_settings')
      .insert({ id: false as unknown as true, product_name: 'second row' })
    expect(insertErr).not.toBeNull()
  })

  it('can read but not write universities (16-prep reference data)', async () => {
    const { error: readErr } = await member.from('universities').select('id').limit(1)
    expect(readErr).toBeNull()
    const { error: insertErr } = await member
      .from('universities')
      .insert({ name: 'RLS Test University — must be rejected' })
    expect(insertErr).not.toBeNull()
  })

  it('cannot end or create position assignments (15 turnover gate)', async () => {
    const { data: ended } = await member
      .from('position_assignments')
      .update({ term_end: '2099-01-01' })
      .is('term_end', null)
      .select('id')
    expect(ended ?? []).toHaveLength(0)

    const { data: myGroups } = await member.rpc('get_my_group_ids')
    const { data: auth } = await member.auth.getUser()
    const { data: me } = await member
      .from('persons')
      .select('id')
      .eq('auth_user_id', auth.user!.id)
      .single()
    const { data: positions } = await member.from('positions').select('id').limit(1)
    const { error } = await member.from('position_assignments').insert({
      group_id: myGroups![0],
      position_id: positions![0].id,
      person_id: me!.id,
      term_start: '2099-01-01',
      assigned_by: me!.id,
    })
    expect(error).not.toBeNull()
  })

  it("cannot read other people's sensitive details (8.12)", async () => {
    const { data: auth } = await member.auth.getUser()
    const { data: me } = await member
      .from('persons')
      .select('id')
      .eq('auth_user_id', auth.user!.id)
      .single()
    const { data } = await member.from('person_sensitive_details').select('person_id')
    for (const row of data ?? []) {
      expect(row.person_id).toBe(me!.id)
    }
  })
})

describe('schema-first tables (phases 9–13)', () => {
  it('anon sees none of the new tables', async () => {
    for (const table of ['events', 'prospects', 'budgets', 'issues', 'housing_lotteries']) {
      const { data } = await anon.from(table).select('id')
      expect(data ?? [], table).toHaveLength(0)
    }
  })

  it('outsider sees none of the new tables', async () => {
    for (const table of ['events', 'prospects', 'budgets', 'issues', 'reimbursements']) {
      const { data } = await outsider.from(table).select('id')
      expect(data ?? [], table).toHaveLength(0)
    }
  })

  // Migration 20260720000002 opened prospect INSERT to any group member —
  // the rush gate now lives on UPDATE/DELETE (pipeline moves). A blocked
  // update/delete is a silent 0-row no-op, so assert via .select() + length.
  it('member cannot move or remove a prospect (rush-module gate)', async () => {
    const { data: prospects } = await member.from('prospects').select('id, status').limit(1)
    if (!prospects?.length) return
    const target = prospects[0]
    const { data: updated } = await member
      .from('prospects')
      .update({ status: target.status })
      .eq('id', target.id)
      .select('id')
    expect(updated ?? []).toHaveLength(0)
    const { data: deleted } = await member
      .from('prospects')
      .delete()
      .eq('id', target.id)
      .select('id')
    expect(deleted ?? []).toHaveLength(0)
  })

  it('member cannot create a budget (treasurer gate)', async () => {
    const { data: myGroups } = await member.rpc('get_my_group_ids')
    const { error } = await member.from('budgets').insert({
      group_id: myGroups![0],
      term_id: '00000000-0000-0000-0000-000000000000',
      created_by: '00000000-0000-0000-0000-000000000000',
    })
    expect(error).not.toBeNull()
  })

  it('member cannot add lottery point adjustments (house-manager gate)', async () => {
    const { data: myGroups } = await member.rpc('get_my_group_ids')
    const { data: auth } = await member.auth.getUser()
    const { data: me } = await member
      .from('persons')
      .select('id')
      .eq('auth_user_id', auth.user!.id)
      .single()
    const { error } = await member.from('housing_point_adjustments').insert({
      group_id: myGroups![0],
      person_id: me!.id,
      amount: 100,
      reason: 'RLS test — must be rejected',
      logged_by: me!.id,
    })
    expect(error).not.toBeNull()
  })

  it('member CAN report an issue; cannot triage it; officer cleans up', async () => {
    const { data: myGroups } = await member.rpc('get_my_group_ids')
    const { data: auth } = await member.auth.getUser()
    const { data: me } = await member
      .from('persons')
      .select('id')
      .eq('auth_user_id', auth.user!.id)
      .single()
    const { data: issue, error } = await member
      .from('issues')
      .insert({
        group_id: myGroups![0],
        kind: 'operations',
        title: 'RLS suite round-trip issue',
        reported_by: me!.id,
      })
      .select('id')
      .single()
    expect(error).toBeNull()

    const { data: updated } = await member
      .from('issues')
      .update({ status: 'acknowledged' })
      .eq('id', issue!.id)
      .select('id')
    expect(updated ?? []).toHaveLength(0)

    const { error: delError } = await officer.from('issues').delete().eq('id', issue!.id)
    expect(delError).toBeNull()
  })

  it('module helper: officer resolves module groups, member resolves none', async () => {
    const { data: officerRush } = await officer.rpc('get_my_module_admin_group_ids', {
      p_module: 'rush',
    })
    expect(officerRush?.length).toBeGreaterThan(0)
    const { data: memberRush } = await member.rpc('get_my_module_admin_group_ids', {
      p_module: 'rush',
    })
    expect(memberRush ?? []).toHaveLength(0)
  })
})

describe('document signing round trip (14.2 acceptance)', () => {
  // The full seal→sign lifecycle against the live schema, plus every forgery
  // path the hardening triggers must reject. Runs in order within this block.
  const BODY = 'RLS suite housing contract — integrity round trip'
  const HASH = createHash('sha256').update(BODY, 'utf8').digest('hex')
  let groupId: string
  let officerPersonId: string
  let memberPersonId: string
  let docId: string
  let pkgId: string
  let memberSigId: string
  let officerSigId: string

  beforeAll(async () => {
    // The fixture group must be one the officer ADMINISTERS and the member
    // BELONGS TO — the officer may admin groups the member isn't in
    const { data: officerAdminGroups } = await officer.rpc('get_my_admin_group_ids')
    const { data: memberGroups } = await member.rpc('get_my_group_ids')
    const shared = (officerAdminGroups ?? []).find((g: string) =>
      ((memberGroups ?? []) as string[]).includes(g)
    )
    if (!shared) throw new Error('No shared group between officer and member personas')
    groupId = shared
    const { data: oAuth } = await officer.auth.getUser()
    const { data: op } = await officer
      .from('persons')
      .select('id')
      .eq('auth_user_id', oAuth.user!.id)
      .single()
    officerPersonId = op!.id
    const { data: mAuth } = await member.auth.getUser()
    const { data: mp } = await member
      .from('persons')
      .select('id')
      .eq('auth_user_id', mAuth.user!.id)
      .single()
    memberPersonId = mp!.id
  })

  afterAll(async () => {
    // Non-draft packages are undeletable by design — clean up via service role
    const service = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    })
    if (pkgId) await service.from('document_packages').delete().eq('id', pkgId)
    if (docId) await service.from('documents').delete().eq('id', docId)
  })

  it('member cannot create a contract document; officer can', async () => {
    const { data: myGroups } = await member.rpc('get_my_group_ids')
    const { error: memberErr } = await member.from('documents').insert({
      group_id: myGroups![0],
      created_by: memberPersonId,
      title: 'RLS suite contract (must be rejected)',
      kind: 'contract',
      body: BODY,
    })
    expect(memberErr).not.toBeNull()

    const { data: doc, error } = await officer
      .from('documents')
      .insert({
        group_id: groupId,
        created_by: officerPersonId,
        title: 'RLS suite contract',
        kind: 'contract',
        body: BODY,
      })
      .select('id')
      .single()
    expect(error).toBeNull()
    docId = doc!.id
  })

  it('officer creates a package with two signers; version auto-assigned', async () => {
    const { data: pkg, error } = await officer
      .from('document_packages')
      .insert({ document_id: docId, group_id: groupId, created_by: officerPersonId })
      .select('id, version')
      .single()
    expect(error).toBeNull()
    expect(pkg!.version).toBeGreaterThanOrEqual(1)
    pkgId = pkg!.id

    const { data: sigs, error: sigErr } = await officer
      .from('document_signatures')
      .insert([
        {
          package_id: pkgId,
          signer_person_id: memberPersonId,
          signer_role: 'resident',
          sign_order: 0,
          consent_text: 'I agree to the RLS suite contract terms.',
        },
        {
          package_id: pkgId,
          signer_person_id: officerPersonId,
          signer_role: 'manager',
          sign_order: 1,
          consent_text: 'I agree to the RLS suite contract terms.',
        },
      ])
      .select('id, signer_person_id')
    expect(sigErr).toBeNull()
    memberSigId = sigs!.find((s) => s.signer_person_id === memberPersonId)!.id
    officerSigId = sigs!.find((s) => s.signer_person_id === officerPersonId)!.id
  })

  it('member cannot seal the package', async () => {
    const { data: updated } = await member
      .from('document_packages')
      .update({ signing_status: 'pending_signatures' })
      .eq('id', pkgId)
      .select('id')
    expect(updated ?? []).toHaveLength(0)
  })

  it('officer seals: hashes stamped, then status flips', async () => {
    const { error: hashErr } = await officer
      .from('document_signatures')
      .update({ document_hash_at_request: HASH })
      .eq('package_id', pkgId)
    expect(hashErr).toBeNull()

    const { data: sealed, error } = await officer
      .from('document_packages')
      .update({ signing_status: 'pending_signatures', sealed_by: officerPersonId })
      .eq('id', pkgId)
      .eq('signing_status', 'draft')
      .select('id')
    expect(error).toBeNull()
    expect(sealed).toHaveLength(1)
  })

  it('sealed document body cannot be edited', async () => {
    const { error } = await officer.from('documents').update({ body: 'tampered' }).eq('id', docId)
    expect(error).not.toBeNull()
  })

  it('signing with a wrong hash is rejected by the DB', async () => {
    const { error } = await member
      .from('document_signatures')
      .update({ status: 'signed', document_hash_at_signing: 'not-the-hash' })
      .eq('id', memberSigId)
    expect(error).not.toBeNull()
  })

  it('the manager cannot sign the member’s row (forgery)', async () => {
    const { error } = await officer
      .from('document_signatures')
      .update({ status: 'signed', document_hash_at_signing: HASH })
      .eq('id', memberSigId)
    expect(error).not.toBeNull()
  })

  it('the signer signs their own row with the correct hash', async () => {
    const { data, error } = await member
      .from('document_signatures')
      .update({ status: 'signed', document_hash_at_signing: HASH })
      .eq('id', memberSigId)
      .select('signed_at')
    expect(error).toBeNull()
    expect(data![0].signed_at).not.toBeNull()
  })

  it('a signed row is immutable', async () => {
    const { error } = await member
      .from('document_signatures')
      .update({ user_agent: 'forged-agent' })
      .eq('id', memberSigId)
    expect(error).not.toBeNull()
  })

  it('fully_signed is rejected while a signature is outstanding', async () => {
    const { error } = await officer
      .from('document_packages')
      .update({ signing_status: 'fully_signed' })
      .eq('id', pkgId)
    expect(error).not.toBeNull()
  })

  it('after the counter-signature the package completes — and is then frozen', async () => {
    const { error: signErr } = await officer
      .from('document_signatures')
      .update({ status: 'signed', document_hash_at_signing: HASH })
      .eq('id', officerSigId)
    expect(signErr).toBeNull()

    const { error: fullErr } = await officer
      .from('document_packages')
      .update({ signing_status: 'fully_signed' })
      .eq('id', pkgId)
    expect(fullErr).toBeNull()

    // No reopening the record...
    const { error: reopenErr } = await officer
      .from('document_packages')
      .update({ signing_status: 'draft' })
      .eq('id', pkgId)
    expect(reopenErr).not.toBeNull()

    // ...and no deleting it (draft-only delete policy → 0 rows)
    const { data: deleted } = await officer
      .from('document_packages')
      .delete()
      .eq('id', pkgId)
      .select('id')
    expect(deleted ?? []).toHaveLength(0)
  })

  it('the contract document is invisible to a non-party group member', async () => {
    // outsider: no membership → blind. A second plain member would be the
    // sharper probe; the member persona here IS a party, so assert the
    // outsider case and that the party can read their contract.
    const { data: outsiderDocs } = await outsider.from('documents').select('id').eq('id', docId)
    expect(outsiderDocs ?? []).toHaveLength(0)
    const { data: partyDocs } = await member.from('documents').select('id').eq('id', docId)
    expect(partyDocs).toHaveLength(1)
  })
})

describe('tenant provisioning + isolation (16.4)', () => {
  // The outsider persona is temporarily promoted to platform admin (via the
  // service role), provisions a brand-new tenant through the atomic RPC, and
  // the suite proves the existing tenant's members are blind to it — the
  // second-tenant fixture the isolation claim requires (review tightening #6).
  const service = () =>
    createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    })
  const RUN = Date.now().toString(36)
  let outsiderUid: string
  let orgId: string | undefined
  let groupId: string | undefined
  let adminPersonId: string | undefined
  let parentId: string

  beforeAll(async () => {
    const { data: auth } = await outsider.auth.getUser()
    outsiderUid = auth.user!.id
    await service().from('platform_admins').insert({ id: outsiderUid, email: 'outsider@test.com' })
    const { data: parent } = await service()
      .from('parent_organizations')
      .select('id')
      .limit(1)
      .single()
    parentId = parent!.id
  })

  afterAll(async () => {
    const s = service()
    if (groupId) {
      await s.from('claim_tokens').delete().eq('group_id', groupId)
      await s.from('group_memberships').delete().eq('group_id', groupId)
      await s.from('terms').delete().eq('group_id', groupId)
      await s.from('term_definitions').delete().eq('group_id', groupId)
      await s.from('role_types').delete().eq('group_id', groupId)
      await s.from('status_definitions').delete().eq('group_id', groupId)
      await s.from('groups').delete().eq('id', groupId)
    }
    if (adminPersonId) await s.from('persons').delete().eq('id', adminPersonId)
    if (orgId) await s.from('organizations').delete().eq('id', orgId)
    await s.from('platform_admins').delete().eq('id', outsiderUid)
  })

  it('a plain member cannot provision a tenant', async () => {
    const { error } = await member.rpc('provision_chapter', {
      p_parent_org_id: parentId,
      p_org_name: 'RLS Denied Chapter',
      p_org_slug: `rls-denied-${RUN}`,
      p_university_id: null,
      p_group_name: 'Chapter',
      p_group_slug: 'chapter',
      p_term_name: 'Fall 2099',
      p_term_starts: '2099-08-01',
      p_term_ends: '2099-12-15',
      p_admin_email: 'nobody@test.com',
      p_admin_name: 'Nobody',
    })
    expect(error).not.toBeNull()
  })

  it('a platform admin provisions a full tenant in one call', async () => {
    // 16.5/16.7: new-group features = platform default_features overlaid by
    // the national tier's features_default. Stamp a temporary probe key at
    // EACH tier (plus a national flip of an existing platform key),
    // provision, and restore both right after the RPC.
    const s = service()
    const { data: platform } = await s.from('platform_settings').select('default_features').single()
    const originalPlatformFeatures =
      (platform?.default_features as Record<string, boolean> | null) ?? {}
    const platformHouse = originalPlatformFeatures.house === true
    await s
      .from('platform_settings')
      .update({
        default_features: { ...originalPlatformFeatures, platform_probe_feature: true },
      })
      .eq('id', true)
    const { data: parentBefore } = await s
      .from('parent_organizations')
      .select('settings')
      .eq('id', parentId)
      .single()
    const originalSettings = (parentBefore?.settings as Record<string, unknown> | null) ?? {}
    await s
      .from('parent_organizations')
      .update({
        settings: {
          ...originalSettings,
          features_default: { rls_probe_feature: true, house: !platformHouse },
        },
      })
      .eq('id', parentId)

    const { data, error } = await outsider.rpc('provision_chapter', {
      p_parent_org_id: parentId,
      p_org_name: `RLS Iso Chapter ${RUN}`,
      p_org_slug: `rls-iso-${RUN}`,
      p_university_id: null,
      p_group_name: 'Chapter',
      p_group_slug: 'chapter',
      p_term_name: 'Fall 2099',
      p_term_starts: '2099-08-01',
      p_term_ends: '2099-12-15',
      p_admin_email: `rls-iso-admin-${RUN}@test.com`,
      p_admin_name: 'Iso Admin',
    })
    await s.from('parent_organizations').update({ settings: originalSettings }).eq('id', parentId)
    await s
      .from('platform_settings')
      .update({ default_features: originalPlatformFeatures })
      .eq('id', true)
    expect(error).toBeNull()
    const result = data as unknown as {
      organization_id: string
      group_id: string
      term_id: string
      admin_person_id: string
      claim_token: string
    }
    orgId = result.organization_id
    groupId = result.group_id
    adminPersonId = result.admin_person_id
    expect(result.term_id).toBeTruthy()
    expect(result.claim_token).toBeTruthy()

    // Provisioning is complete: roles + membership + token all landed
    const { count: roleCount } = await s
      .from('role_types')
      .select('id', { count: 'exact', head: true })
      .eq('group_id', result.group_id)
    expect(roleCount).toBe(2)
    const { count: tokenCount } = await s
      .from('claim_tokens')
      .select('id', { count: 'exact', head: true })
      .eq('group_id', result.group_id)
    expect(tokenCount).toBe(1)

    // 16.5/16.7 overlay: the platform-tier probe flowed through (16.7 accept
    // — changing the default-on set changes what new groups receive), the
    // novel national key arrived, and the national flip beat the platform
    // default
    const { data: newGroup } = await s
      .from('groups')
      .select('features')
      .eq('id', result.group_id)
      .single()
    const features = (newGroup?.features as Record<string, boolean> | null) ?? {}
    expect(features.platform_probe_feature).toBe(true)
    expect(features.rls_probe_feature).toBe(true)
    expect(features.house).toBe(!platformHouse)
  })

  it('a platform admin CAN update platform_settings (audit-trigger regression)', async () => {
    // 20260812000001: the original audit trigger inserted the boolean
    // singleton PK into data_change_log.record_id uuid, so EVERY update
    // failed. Value-neutral write: rewrite product_name with itself.
    const { data: current } = await outsider
      .from('platform_settings')
      .select('product_name')
      .single()
    const { data: updated, error } = await outsider
      .from('platform_settings')
      .update({ product_name: current!.product_name, updated_by: outsiderUid })
      .eq('id', true)
      .select('id')
    expect(error).toBeNull()
    expect(updated).toHaveLength(1)
  })

  it('granting platform admin writes an INSERT audit row (16.3 fix)', async () => {
    // The beforeAll grant of the outsider is the INSERT under test
    const { data: rows } = await service()
      .from('data_change_log')
      .select('id, action, new_data')
      .eq('table_name', 'platform_admins')
      .eq('record_id', outsiderUid)
      .eq('action', 'INSERT')
    expect(rows?.length ?? 0).toBeGreaterThanOrEqual(1)
  })

  it('members of the existing tenant are blind to the new one', async () => {
    expect(groupId).toBeTruthy()
    for (const client of [member, officer]) {
      const { data: groups } = await client.from('groups').select('id').eq('id', groupId!)
      expect(groups ?? []).toHaveLength(0)
      const { data: orgs } = await client.from('organizations').select('id').eq('id', orgId!)
      expect(orgs ?? []).toHaveLength(0)
      const { data: tokens } = await client
        .from('claim_tokens')
        .select('id')
        .eq('group_id', groupId!)
      expect(tokens ?? []).toHaveLength(0)
    }
  })
})

describe('officer (full access)', () => {
  it('is a group admin', async () => {
    const { data } = await officer.rpc('get_my_admin_group_ids')
    expect(data?.length).toBeGreaterThan(0)
  })

  it('resolves organization ids through the rebuilt helper (8.9)', async () => {
    const { data, error } = await officer.rpc('get_my_organization_ids')
    expect(error).toBeNull()
    expect(data?.length).toBeGreaterThan(0)
  })

  it("can read group members' sensitive details (8.12)", async () => {
    const { error } = await officer.from('person_sensitive_details').select('person_id').limit(1)
    expect(error).toBeNull()
  })
})
