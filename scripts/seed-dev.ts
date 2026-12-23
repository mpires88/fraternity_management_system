/**
 * Dev seed script — v3 schema.
 *
 * Idempotently builds a self-contained TEST TENANT and puts the @test.com
 * personas in it. LOCAL Docker database only (user decision 2026-12-20): the
 * personas' password is public, so the script refuses any other address
 * (docs/DEV.md).
 *
 *   Test National (parent_organizations, slug test-national)
 *     └─ Test Chapter (organizations, slug test-chapter)
 *          ├─ Chapter            (chapter, primary)     ← member, officer, admin
 *          ├─ Test Housing Corp  (housing_corp)  oversees the chapter  ← admin
 *          └─ Test Alumni Chapter (alumni_chapter) supports the chapter ← officer
 *
 * Also: role types, the current term, and a test house with
 * two rooms (officer in 101, member in 102). Re-running only fills gaps.
 * Never touches another tenant. platform@test.com is a platform admin with no
 * membership anywhere — safe only because this never runs on the hosted DB.
 *
 * Run:  npx tsx --env-file=.env.local scripts/seed-dev.ts
 * App:  /tn-tc/chapter/dashboard
 */

import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

// These scripts create logins with a public password. They belong in the
// local Docker database only — never in the hosted one, where real people
// are (user decision 2026-12-20, docs/DEV.md).
const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(url)
if (!isLocal) {
  console.error(
    `Refusing to seed ${url}: test data goes in the local Docker database only.\n` +
      'Start it with `npm run db:local:start` and point .env.local at it.'
  )
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const PASSWORD = 'password123'

const TEST_TENANT = {
  parentSlug: 'test-national',
  orgSlug: 'test-chapter',
  chapterSlug: 'chapter',
} as const

type GroupKey = 'chapter' | 'housing' | 'alumni'

const GROUPS: Record<
  GroupKey,
  {
    name: string
    slug: string
    group_type: string
    is_primary: boolean
    roles: { full: string; limited: string }
  }
> = {
  chapter: {
    name: 'Chapter',
    slug: 'chapter',
    group_type: 'chapter',
    is_primary: true,
    roles: { full: 'Admin', limited: 'Member' },
  },
  housing: {
    name: 'Test Housing Corp',
    slug: 'housing-corp',
    group_type: 'housing_corp',
    is_primary: false,
    roles: { full: 'Director', limited: 'Member' },
  },
  alumni: {
    name: 'Test Alumni Chapter',
    slug: 'alumni',
    group_type: 'alumni_chapter',
    is_primary: false,
    roles: { full: 'Alumni Officer', limited: 'Alumnus' },
  },
}

/** Every module on, so each feature can be exercised in the test tenant. */
const ALL_FEATURES = {
  dues: true,
  rush: true,
  house: true,
  tasks: true,
  budget: true,
  events: true,
  issues: true,
  voting: true,
  members: true,
  meetings: true,
  documents: true,
  elections: true,
  subgroups: true,
  recruitment: true,
  announcements: true,
}

const PERSONAS: {
  email: string
  name: string
  /** `office` is the slug of a standard office held this term (see 20261221000011). */
  memberships: { group: GroupKey; level: 'full' | 'limited'; office?: string }[]
}[] = [
  {
    email: 'admin@test.com',
    name: 'Test Admin',
    memberships: [
      // Admin of the chapter without an office there, on purpose: the persona
      // for "an admin who is not an officer".
      { group: 'chapter', level: 'full' },
      { group: 'housing', level: 'full', office: 'presiding_officer' },
    ],
  },
  {
    email: 'officer@test.com',
    name: 'Test Officer',
    memberships: [
      { group: 'chapter', level: 'full', office: 'presiding_officer' },
      { group: 'alumni', level: 'full', office: 'presiding_officer' },
    ],
  },
  {
    email: 'member@test.com',
    name: 'Test Member',
    memberships: [{ group: 'chapter', level: 'limited' }],
  },
  { email: 'outsider@test.com', name: 'Test Outsider', memberships: [] },
  { email: 'platform@test.com', name: 'Test Platform Admin', memberships: [] },
]

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what}: ${error?.message ?? 'no row returned'}`)
}

/** Select by `match`; insert `row` (merged with `match`) when nothing matches. */
async function ensure(
  table: string,
  match: Record<string, string | boolean | null>,
  row: Record<string, unknown> = {}
): Promise<string> {
  let q = supabase.from(table).select('id')
  for (const [k, v] of Object.entries(match)) q = v === null ? q.is(k, null) : q.eq(k, v)
  const { data: found, error: findErr } = await q.limit(1).maybeSingle()
  if (findErr) fail(`${table} lookup`, findErr)
  if (found) return found.id as string
  const { data, error } = await supabase
    .from(table)
    .insert({ ...match, ...row })
    .select('id')
    .single()
  if (error || !data) fail(`${table} insert`, error)
  console.log(`  + ${table} ${JSON.stringify(match)}`)
  return data.id as string
}

async function ensureAuthUser(email: string): Promise<string> {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  })
  if (!error) return data.user.id

  if (error.message.includes('already been registered')) {
    const { data: list } = await supabase.auth.admin.listUsers({ perPage: 1000 })
    const existing = list?.users?.find((u) => u.email === email)
    if (existing) return existing.id
  }
  throw new Error(`Failed to create auth user ${email}: ${error.message}`)
}

/** The person holds that standard office of the group for its active term. */
async function ensureOffice(personId: string, groupId: string, slug: string) {
  const { data: position } = await supabase
    .from('positions')
    .select('id')
    .eq('group_id', groupId)
    .eq('slug', slug)
    .maybeSingle()
  if (!position) throw new Error(`No office "${slug}" in group ${groupId}`)
  const { data: term } = await supabase
    .from('terms')
    .select('id, starts_on, ends_on')
    .eq('group_id', groupId)
    .eq('status', 'active')
    .limit(1)
    .single()
  if (!term) throw new Error(`No active term in group ${groupId}`)
  await ensure(
    'position_assignments',
    { position_id: position.id, person_id: personId, term_id: term.id },
    { group_id: groupId, term_start: term.starts_on, term_end: term.ends_on }
  )
}

/** The academic term covering today: Fall = Sep 1 – Jan 15, Spring = Jan 16 – May 31. */
function currentTerm(today = new Date()) {
  const y = today.getFullYear()
  const m = today.getMonth() + 1
  const d = today.getDate()
  const inFall = m >= 6 || (m === 1 && d <= 15)
  if (inFall) {
    const startYear = m === 1 ? y - 1 : y
    return {
      name: `Fall ${startYear}`,
      year: startYear,
      starts_on: `${startYear}-09-01`,
      ends_on: `${startYear + 1}-01-15`,
      definition: 'fall',
    }
  }
  return {
    name: `Spring ${y}`,
    year: y,
    starts_on: `${y}-01-16`,
    ends_on: `${y}-05-31`,
    definition: 'spring',
  }
}

async function main() {
  console.log('Seeding the test tenant (v3 schema)...\n')

  // ── Tenant ────────────────────────────────────────────────────────────────
  const parentId = await ensure(
    'parent_organizations',
    { slug: TEST_TENANT.parentSlug },
    { name: 'Test National', org_type: 'fraternity', status: 'active' }
  )
  const orgId = await ensure(
    'organizations',
    { slug: TEST_TENANT.orgSlug, parent_organization_id: parentId },
    { name: 'Test Chapter', org_type: 'chapter' }
  )

  const groupIds = {} as Record<GroupKey, string>
  const roleIds = {} as Record<GroupKey, { full: string; limited: string }>
  for (const [key, g] of Object.entries(GROUPS) as [GroupKey, (typeof GROUPS)[GroupKey]][]) {
    const groupId = await ensure(
      'groups',
      { organization_id: orgId, slug: g.slug },
      { name: g.name, group_type: g.group_type, is_primary: g.is_primary, features: ALL_FEATURES }
    )
    groupIds[key] = groupId
    // Same permission flags provision_chapter gives a new chapter
    const full = await ensure(
      'role_types',
      { group_id: groupId, access_level: 'full' },
      {
        name: g.roles.full,
        slug: 'admin',
        is_default: false,
        can_vote: true,
        can_hold_office: true,
        can_view_roster: true,
        can_view_documents: true,
        can_view_financials: true,
        can_view_minutes: true,
        can_attend_events: true,
        can_speak_at_meetings: true,
        can_submit_expenses: true,
      }
    )
    const limited = await ensure(
      'role_types',
      { group_id: groupId, access_level: 'limited' },
      {
        name: g.roles.limited,
        slug: 'member',
        is_default: true,
        can_vote: true,
        can_hold_office: true,
        can_view_roster: true,
        can_view_documents: true,
        can_view_financials: false,
        can_view_minutes: true,
        can_attend_events: true,
        can_speak_at_meetings: true,
        can_submit_expenses: false,
      }
    )
    roleIds[key] = { full, limited }

    // Term definitions + the current term
    const fallDef = await ensure(
      'term_definitions',
      { group_id: groupId, slug: 'fall' },
      { name: 'Fall', ordinal: 1, start_month: 9, start_day: 1, end_month: 1, end_day: 15 }
    )
    const springDef = await ensure(
      'term_definitions',
      { group_id: groupId, slug: 'spring' },
      { name: 'Spring', ordinal: 2, start_month: 1, start_day: 16, end_month: 5, end_day: 31 }
    )
    const t = currentTerm()
    await ensure(
      'terms',
      { group_id: groupId, name: t.name },
      {
        definition_id: t.definition === 'fall' ? fallDef : springDef,
        year: t.year,
        starts_on: t.starts_on,
        ends_on: t.ends_on,
        status: 'active',
        has_budget: true,
        has_elections: true,
        has_rollover: true,
        has_rush: key === 'chapter',
        officer_selection: 'elected',
      }
    )
  }

  const { data: activeStatus } = await supabase
    .from('status_definitions')
    .select('id')
    .is('group_id', null)
    .eq('slug', 'active')
    .eq('is_base', true)
    .single()
  if (!activeStatus) throw new Error('Base "active" status_definition not found')

  // ── Relationships: housing corp oversees, alumni chapter supports ─────────
  const { data: relTypes } = await supabase.from('org_relationship_types').select('id, slug')
  const relType = (slug: string) => {
    const r = relTypes?.find((t) => t.slug === slug)
    if (!r) throw new Error(`org_relationship_types "${slug}" not found`)
    return r.id
  }
  for (const [parent, type] of [
    ['housing', 'oversees'],
    ['alumni', 'supports'],
  ] as const) {
    await ensure(
      'group_relationships',
      {
        parent_group_id: groupIds[parent],
        child_group_id: groupIds.chapter,
        relationship_type_id: relType(type),
      },
      { status: 'active', settings: { proposed_by: 'parent' } }
    )
  }

  // Officer positions are not seeded here: every new group already gets the
  // standard offices from the database (20261221000011). Adding them again
  // under other slugs made a second President and House Manager.

  // ── A test house with two rooms ───────────────────────────────────────────
  const facilityId = await ensure(
    'facilities',
    { organization_id: orgId, name: 'Test House' },
    {
      managed_by_group_id: groupIds.housing,
      street_address: '1 Test Street',
      city: 'Testville',
      state: 'MA',
      zip_code: '00000',
      is_active: true,
    }
  )
  const roomIds = {
    '101': await ensure(
      'rooms',
      { facility_id: facilityId, room_number: '101' },
      { name: 'Room 101', capacity: 2 }
    ),
    '102': await ensure(
      'rooms',
      { facility_id: facilityId, room_number: '102' },
      { name: 'Room 102', capacity: 2 }
    ),
  }
  const { data: chapterTerm } = await supabase
    .from('terms')
    .select('id, starts_on')
    .eq('group_id', groupIds.chapter)
    .eq('status', 'active')
    .limit(1)
    .single()
  if (!chapterTerm) throw new Error('No active chapter term')

  // ── Personas ──────────────────────────────────────────────────────────────
  for (const persona of PERSONAS) {
    const userId = await ensureAuthUser(persona.email)
    console.log(`\n${persona.name} (${persona.email})`)

    const { error: personErr } = await supabase.from('persons').upsert(
      {
        id: userId,
        auth_user_id: userId,
        full_name: persona.name,
        personal_email: persona.email,
        school_email: persona.email,
      },
      { onConflict: 'id' }
    )
    if (personErr) fail('persons upsert', personErr)

    for (const m of persona.memberships) {
      await ensure(
        'group_memberships',
        { person_id: userId, group_id: groupIds[m.group], ended_at: null },
        {
          role_type_id: roleIds[m.group][m.level],
          status_id: activeStatus.id,
          joined_at: '2024-08-20',
        }
      )
      if (m.office) await ensureOffice(userId, groupIds[m.group], m.office)
    }

    if (persona.email === 'platform@test.com') {
      const { error: paErr } = await supabase
        .from('platform_admins')
        .upsert({ id: userId, email: persona.email }, { onConflict: 'id' })
      if (paErr) fail('platform_admins upsert', paErr)
    }

    const room =
      persona.email === 'officer@test.com'
        ? '101'
        : persona.email === 'member@test.com'
          ? '102'
          : null
    if (room) {
      await ensure(
        'room_assignments',
        { member_id: userId, room_id: roomIds[room], term_id: chapterTerm.id },
        { starts_on: chapterTerm.starts_on }
      )
    }
  }

  console.log('\n--- Done ---')
  console.log('Logins (all password123), local database only:')
  console.log(
    '  admin@test.com    — admin of the chapter (no office); President of the housing corp'
  )
  console.log(
    '  officer@test.com  — President of the chapter and of the alumni chapter (admin of both); Room 101'
  )
  console.log('  member@test.com   — plain chapter member; Room 102')
  console.log('  outsider@test.com — no membership, sees nothing')
  console.log('  platform@test.com — platform admin, no membership')
  console.log(`URL: /tn-tc/${TEST_TENANT.chapterSlug}/dashboard`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
