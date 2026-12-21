/**
 * Feature seed script — populates requirements, events, rush prospects,
 * polls, housing, budgets, and reimbursements with realistic test data.
 *
 * Prerequisites: run seed-dev.ts first (creates auth users + personas).
 *
 * Run:  npx tsx --env-file=.env.local scripts/seed-features.ts
 *
 * Idempotent — uses upsert where possible, skips if rows already exist.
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

// ── Deterministic UUIDs for seed data ──────────────────────────────────────
// Using v5-style prefixed UUIDs so re-runs upsert cleanly.
const ID = {
  // Event categories
  catMeeting: '00000000-5eed-0001-0001-000000000001',
  catSocial: '00000000-5eed-0001-0002-000000000002',
  catPhilanthropy: '00000000-5eed-0001-0003-000000000003',
  catRush: '00000000-5eed-0001-0004-000000000004',

  // Events
  evChapterMeeting: '00000000-5eed-0002-0001-000000000001',
  evExecBoard: '00000000-5eed-0002-0002-000000000002',
  evMixer: '00000000-5eed-0002-0003-000000000003',
  evVolunteer: '00000000-5eed-0002-0004-000000000004',
  evRushBBQ: '00000000-5eed-0002-0005-000000000005',
  evRushGameNight: '00000000-5eed-0002-0006-000000000006',
  evFormal: '00000000-5eed-0002-0007-000000000007',
  evStudyHours: '00000000-5eed-0002-0008-000000000008',

  // Requirements
  reqDues: '00000000-5eed-0003-0001-000000000001',
  reqService: '00000000-5eed-0003-0002-000000000002',
  reqStudyHours: '00000000-5eed-0003-0003-000000000003',
  reqChapterAttendance: '00000000-5eed-0003-0004-000000000004',

  // Prospects
  prospMarcus: '00000000-5eed-0004-0001-000000000001',
  prospElena: '00000000-5eed-0004-0002-000000000002',
  prospJamal: '00000000-5eed-0004-0003-000000000003',
  prospLiam: '00000000-5eed-0004-0004-000000000004',
  prospAisha: '00000000-5eed-0004-0005-000000000005',

  // Polls
  pollBudgetRatify: '00000000-5eed-0005-0001-000000000001',
  pollMascot: '00000000-5eed-0005-0002-000000000002',
  pollBidMarcus: '00000000-5eed-0005-0003-000000000003',

  // Poll options
  optBudgetYes: '00000000-5eed-0006-0001-000000000001',
  optBudgetNo: '00000000-5eed-0006-0002-000000000002',
  optMascotDog: '00000000-5eed-0006-0003-000000000003',
  optMascotEagle: '00000000-5eed-0006-0004-000000000004',
  optMascotBear: '00000000-5eed-0006-0005-000000000005',
  optBidYes: '00000000-5eed-0006-0006-000000000006',
  optBidNo: '00000000-5eed-0006-0007-000000000007',

  // Facilities & rooms
  facChapterHouse: '00000000-5eed-0007-0001-000000000001',
  roomA101: '00000000-5eed-0008-0001-000000000001',
  roomA102: '00000000-5eed-0008-0002-000000000002',
  roomA103: '00000000-5eed-0008-0003-000000000003',
  roomB201: '00000000-5eed-0008-0004-000000000004',
  roomB202: '00000000-5eed-0008-0005-000000000005',
  roomCommon: '00000000-5eed-0008-0006-000000000006',

  // Budgets
  budgetFall: '00000000-5eed-0009-0001-000000000001',
  proposalSocial: '00000000-5eed-000a-0001-000000000001',
  proposalOps: '00000000-5eed-000a-0002-000000000002',

  // Reimbursements
  reimbPizza: '00000000-5eed-000b-0001-000000000001',
  reimbSupplies: '00000000-5eed-000b-0002-000000000002',
  reimbVenue: '00000000-5eed-000b-0003-000000000003',
} as const

async function main() {
  console.log('Seeding feature data...\n')

  // ── Resolve references ───────────────────────────────────────────────────
  const { data: parentOrg } = await supabase
    .from('parent_organizations')
    .select('id')
    .eq('slug', 'test-national')
    .single()
  if (!parentOrg)
    throw new Error('parent_organizations "test-national" not found — run seed-dev.ts first')

  const { data: org } = await supabase
    .from('organizations')
    .select('id')
    .eq('slug', 'test-chapter')
    .eq('parent_organization_id', parentOrg.id)
    .single()
  if (!org) throw new Error('organizations "test-chapter" not found')

  const { data: group } = await supabase
    .from('groups')
    .select('id')
    .eq('organization_id', org.id)
    .eq('group_type', 'chapter')
    .single()
  if (!group) throw new Error('chapter group not found')

  const { data: activeTerm } = await supabase
    .from('terms')
    .select('id, name, starts_on, ends_on')
    .eq('group_id', group.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle()
  if (!activeTerm) throw new Error('No active term — run seed-dev.ts first')

  // Look up test persons
  const personEmails = ['admin@test.com', 'officer@test.com', 'member@test.com']
  const persons: Record<string, string> = {}
  for (const email of personEmails) {
    const { data: p } = await supabase
      .from('persons')
      .select('id')
      .eq('personal_email', email)
      .maybeSingle()
    if (!p) throw new Error(`Person ${email} not found — run seed-dev.ts first`)
    persons[email] = p.id
  }

  const adminId = persons['admin@test.com']
  const officerId = persons['officer@test.com']
  const memberId = persons['member@test.com']
  const groupId = group.id
  const orgId = org.id
  const termId = activeTerm.id
  const termStart = activeTerm.starts_on
  const termEnd = activeTerm.ends_on

  // Date helpers — relative to term start
  function termDate(daysOffset: number): string {
    const d = new Date(termStart)
    d.setDate(d.getDate() + daysOffset)
    return d.toISOString()
  }

  function termDateOnly(daysOffset: number): string {
    const d = new Date(termStart)
    d.setDate(d.getDate() + daysOffset)
    return d.toISOString().split('T')[0]
  }

  console.log(`Group: ${groupId}`)
  console.log(`Term: ${activeTerm.name} (${termId})`)
  console.log(`Admin: ${adminId}, Officer: ${officerId}, Member: ${memberId}\n`)

  // ── 1. Event Categories ──────────────────────────────────────────────────
  console.log('--- Event Categories ---')
  const categories = [
    {
      id: ID.catMeeting,
      name: 'Chapter Meeting',
      group_id: groupId,
      color: '#3b82f6',
      icon: 'users',
    },
    { id: ID.catSocial, name: 'Social', group_id: groupId, color: '#8b5cf6', icon: 'party-popper' },
    {
      id: ID.catPhilanthropy,
      name: 'Philanthropy',
      group_id: groupId,
      color: '#10b981',
      icon: 'heart',
    },
    { id: ID.catRush, name: 'Rush', group_id: groupId, color: '#f59e0b', icon: 'star' },
  ]
  const { error: catErr } = await supabase
    .from('event_categories')
    .upsert(categories, { onConflict: 'id' })
  if (catErr) throw new Error(`event_categories: ${catErr.message}`)
  console.log(`  ${categories.length} categories upserted`)

  // ── 2. Events ────────────────────────────────────────────────────────────
  console.log('--- Events ---')
  const events = [
    {
      id: ID.evChapterMeeting,
      group_id: groupId,
      created_by: officerId,
      title: 'Weekly Chapter Meeting',
      starts_at: '2026-07-07T19:00:00.000Z',
      ends_at: '2026-07-07T21:00:00.000Z',
      kind: 'meeting',
      description: 'Regular weekly chapter meeting. Attendance required for all active members.',
      location: 'Chapter House — Great Room',
      term_id: termId,
      category_id: ID.catMeeting,
    },
    {
      id: ID.evExecBoard,
      group_id: groupId,
      created_by: officerId,
      title: 'Executive Board Meeting',
      starts_at: '2026-07-09T18:00:00.000Z',
      ends_at: '2026-07-09T19:30:00.000Z',
      kind: 'meeting',
      description: 'Monthly E-board meeting. Officers only.',
      location: 'Chapter House — Conference Room',
      term_id: termId,
      category_id: ID.catMeeting,
    },
    {
      id: ID.evMixer,
      group_id: groupId,
      created_by: officerId,
      title: 'Mixer with Alpha Phi',
      starts_at: '2026-07-18T21:00:00.000Z',
      ends_at: '2026-07-19T01:00:00.000Z',
      kind: 'social',
      description: 'Joint social event with Alpha Phi sorority. Theme: Hawaiian Luau.',
      location: 'Alpha Phi House',
      term_id: termId,
      category_id: ID.catSocial,
    },
    {
      id: ID.evVolunteer,
      group_id: groupId,
      created_by: adminId,
      title: 'Habitat for Humanity Build Day',
      starts_at: '2026-07-26T09:00:00.000Z',
      ends_at: '2026-07-26T15:00:00.000Z',
      kind: 'service',
      description:
        'Community service event — building homes. Counts toward service hours requirement.',
      location: '1425 Oak Street Build Site',
      term_id: termId,
      category_id: ID.catPhilanthropy,
    },
    {
      id: ID.evRushBBQ,
      group_id: groupId,
      created_by: officerId,
      title: 'Rush Week — BBQ Cookout',
      starts_at: '2026-07-14T17:00:00.000Z',
      ends_at: '2026-07-14T20:00:00.000Z',
      kind: 'recruitment',
      description: 'First rush event of the semester. Casual BBQ to meet prospective members.',
      location: 'Chapter House Backyard',
      term_id: termId,
      category_id: ID.catRush,
    },
    {
      id: ID.evRushGameNight,
      group_id: groupId,
      created_by: officerId,
      title: 'Rush Week — Game Night',
      starts_at: '2026-07-15T19:00:00.000Z',
      ends_at: '2026-07-15T22:00:00.000Z',
      kind: 'recruitment',
      description: 'Second rush event. Board games, video games, pizza.',
      location: 'Chapter House — Rec Room',
      term_id: termId,
      category_id: ID.catRush,
    },
    {
      id: ID.evFormal,
      group_id: groupId,
      created_by: adminId,
      title: 'Fall Formal',
      starts_at: '2026-07-31T19:00:00.000Z',
      ends_at: '2026-08-01T00:00:00.000Z',
      kind: 'social',
      description: 'Annual fall formal dinner and dance. Semi-formal attire required.',
      location: 'Grand Ballroom — University Club',
      term_id: termId,
      category_id: ID.catSocial,
    },
    {
      id: ID.evStudyHours,
      group_id: groupId,
      created_by: officerId,
      title: 'Mandatory Study Hours',
      starts_at: '2026-07-08T18:00:00.000Z',
      ends_at: '2026-07-08T21:00:00.000Z',
      kind: 'meeting',
      description: 'Weekly supervised study hours in the chapter library.',
      location: 'Chapter House — Library',
      term_id: termId,
      category_id: ID.catMeeting,
    },
  ]
  const { error: evErr } = await supabase.from('events').upsert(events, { onConflict: 'id' })
  if (evErr) throw new Error(`events: ${evErr.message}`)
  console.log(`  ${events.length} events upserted`)

  // ── 3. Requirements ──────────────────────────────────────────────────────
  console.log('--- Requirements ---')
  const requirements = [
    {
      id: ID.reqDues,
      group_id: groupId,
      term_id: termId,
      created_by: adminId,
      title: 'Chapter Dues',
      kind: 'payment',
      description: 'Semester chapter dues — covers national fees, insurance, and social fund.',
      due_at: termDate(30),
      amount_cents: 85000,
      assign_to: 'all_active',
    },
    {
      id: ID.reqService,
      group_id: groupId,
      term_id: termId,
      created_by: adminId,
      title: 'Community Service Hours',
      kind: 'quota',
      description: 'Minimum 15 hours of community service per semester. Log hours as you go.',
      due_at: termDate(90),
      quota_target: 15,
      quota_unit: 'hours',
      assign_to: 'all_active',
    },
    {
      id: ID.reqStudyHours,
      group_id: groupId,
      term_id: termId,
      created_by: officerId,
      title: 'Study Hours',
      kind: 'task',
      description: 'Members below a 3.0 GPA must complete 5 hours of supervised study per week.',
      due_at: termDate(90),
      quota_target: 5,
      quota_unit: 'hours',
      assign_to: 'all_active',
    },
    {
      id: ID.reqChapterAttendance,
      group_id: groupId,
      term_id: termId,
      created_by: officerId,
      title: 'Chapter Meeting Attendance',
      kind: 'attendance',
      description:
        'Attend at least 80% of weekly chapter meetings. Absences require advance notice.',
      due_at: termDate(90),
      assign_to: 'all_active',
      occurs_at: termDate(7),
    },
  ]
  const { error: reqErr } = await supabase
    .from('requirements')
    .upsert(requirements, { onConflict: 'id' })
  if (reqErr) throw new Error(`requirements: ${reqErr.message}`)
  console.log(`  ${requirements.length} requirements upserted`)

  // Requirement assignments for our test members
  console.log('  Creating requirement assignments...')
  const assignmentPairs = [
    { reqId: ID.reqDues, personId: officerId },
    { reqId: ID.reqDues, personId: memberId },
    { reqId: ID.reqService, personId: officerId },
    { reqId: ID.reqService, personId: memberId },
    { reqId: ID.reqStudyHours, personId: memberId },
    { reqId: ID.reqChapterAttendance, personId: officerId },
    { reqId: ID.reqChapterAttendance, personId: memberId },
  ]

  for (const { reqId, personId } of assignmentPairs) {
    const { data: existing } = await supabase
      .from('requirement_assignments')
      .select('id')
      .eq('requirement_id', reqId)
      .eq('person_id', personId)
      .maybeSingle()

    if (!existing) {
      await supabase.from('requirement_assignments').insert({
        requirement_id: reqId,
        person_id: personId,
      })
    }
  }

  // Mark the officer's dues as completed
  await supabase
    .from('requirement_assignments')
    .update({ status: 'completed', completed_at: termDate(15) })
    .eq('requirement_id', ID.reqDues)
    .eq('person_id', officerId)

  console.log(`  ${assignmentPairs.length} assignments ensured`)

  // ── 4. Rush Prospects ────────────────────────────────────────────────────
  console.log('--- Rush Prospects ---')
  const prospects = [
    {
      id: ID.prospMarcus,
      group_id: groupId,
      term_id: termId,
      added_by: officerId,
      full_name: 'Marcus Williams',
      email: 'marcus.w@university.edu',
      phone: '555-0101',
      school_year: 'freshman',
      status: 'offered',
      is_legacy: false,
    },
    {
      id: ID.prospElena,
      group_id: groupId,
      term_id: termId,
      added_by: officerId,
      full_name: 'Elena Rodriguez',
      email: 'elena.r@university.edu',
      phone: '555-0102',
      school_year: 'sophomore',
      status: 'prospect',
      is_legacy: false,
    },
    {
      id: ID.prospJamal,
      group_id: groupId,
      term_id: termId,
      added_by: adminId,
      full_name: 'Jamal Thompson',
      email: 'jamal.t@university.edu',
      phone: '555-0103',
      school_year: 'freshman',
      status: 'accepted',
      is_legacy: true,
    },
    {
      id: ID.prospLiam,
      group_id: groupId,
      term_id: termId,
      added_by: officerId,
      full_name: 'Liam Chen',
      email: 'liam.c@university.edu',
      phone: '555-0104',
      school_year: 'freshman',
      status: 'prospect',
      is_legacy: false,
    },
    {
      id: ID.prospAisha,
      group_id: groupId,
      term_id: termId,
      added_by: adminId,
      full_name: 'Aisha Patel',
      email: 'aisha.p@university.edu',
      phone: '555-0105',
      school_year: 'sophomore',
      status: 'declined',
      is_legacy: false,
    },
  ]
  const { error: prospErr } = await supabase
    .from('prospects')
    .upsert(prospects, { onConflict: 'id' })
  if (prospErr) throw new Error(`prospects: ${prospErr.message}`)
  console.log(`  ${prospects.length} prospects upserted`)

  // Prospect feedback
  console.log('  Creating prospect feedback...')
  const feedbacks = [
    {
      prospect_id: ID.prospMarcus,
      author_person_id: officerId,
      body: 'Great conversationalist, very enthusiastic about joining. Strong academic background.',
      rating: 5,
    },
    {
      prospect_id: ID.prospMarcus,
      author_person_id: memberId,
      body: 'Met him at the BBQ — seems like a solid fit for the house.',
      rating: 4,
    },
    {
      prospect_id: ID.prospElena,
      author_person_id: officerId,
      body: 'Attended both rush events. Involved in student government already.',
      rating: 4,
    },
    {
      prospect_id: ID.prospJamal,
      author_person_id: adminId,
      body: 'Legacy — father was ET class of 2001. Well-spoken and motivated.',
      rating: 5,
    },
    {
      prospect_id: ID.prospLiam,
      author_person_id: officerId,
      body: 'Quiet but engaged. CS major, could help with the website.',
      rating: 3,
    },
    {
      prospect_id: ID.prospAisha,
      author_person_id: adminId,
      body: 'Good candidate but decided to rush a different organization.',
      rating: 3,
    },
  ]

  for (const fb of feedbacks) {
    const { data: existing } = await supabase
      .from('prospect_feedback')
      .select('id')
      .eq('prospect_id', fb.prospect_id)
      .eq('author_person_id', fb.author_person_id)
      .maybeSingle()

    if (!existing) {
      await supabase.from('prospect_feedback').insert(fb)
    }
  }
  console.log(`  ${feedbacks.length} feedback entries ensured`)

  // Prospect event attendance
  console.log('  Creating prospect event attendance...')
  const attendances = [
    { event_id: ID.evRushBBQ, prospect_id: ID.prospMarcus, checked_in_by: officerId },
    { event_id: ID.evRushBBQ, prospect_id: ID.prospElena, checked_in_by: officerId },
    { event_id: ID.evRushBBQ, prospect_id: ID.prospJamal, checked_in_by: adminId },
    { event_id: ID.evRushBBQ, prospect_id: ID.prospLiam, checked_in_by: officerId },
    { event_id: ID.evRushBBQ, prospect_id: ID.prospAisha, checked_in_by: adminId },
    { event_id: ID.evRushGameNight, prospect_id: ID.prospMarcus, checked_in_by: officerId },
    { event_id: ID.evRushGameNight, prospect_id: ID.prospJamal, checked_in_by: adminId },
    { event_id: ID.evRushGameNight, prospect_id: ID.prospElena, checked_in_by: officerId },
  ]

  for (const att of attendances) {
    const { data: existing } = await supabase
      .from('event_prospect_attendance')
      .select('id')
      .eq('event_id', att.event_id)
      .eq('prospect_id', att.prospect_id)
      .maybeSingle()

    if (!existing) {
      await supabase.from('event_prospect_attendance').insert(att)
    }
  }
  console.log(`  ${attendances.length} attendance records ensured`)

  // ── 5. Polls ─────────────────────────────────────────────────────────────
  console.log('--- Polls ---')
  const polls = [
    {
      id: ID.pollBudgetRatify,
      group_id: groupId,
      created_by: adminId,
      title: 'Ratify Fall Budget',
      description:
        'Vote to approve the proposed fall semester budget as presented by the Treasurer.',
      status: 'open',
      voting_method: 'supermajority',
      vote_privacy: 'private',
      lifecycle: 'published',
      allow_abstain: true,
      opens_at: termDate(20),
      closes_at: termDate(27),
      quorum: 3,
      term_id: termId,
    },
    {
      id: ID.pollMascot,
      group_id: groupId,
      created_by: officerId,
      title: 'New Chapter Mascot',
      description: 'Vote on the proposed new mascot for chapter T-shirts and merchandise.',
      status: 'closed',
      voting_method: 'plurality',
      vote_privacy: 'public',
      lifecycle: 'archived',
      allow_abstain: false,
      opens_at: termDate(10),
      closes_at: termDate(17),
      term_id: termId,
    },
    {
      id: ID.pollBidMarcus,
      group_id: groupId,
      created_by: officerId,
      title: 'Bid Vote — Marcus Williams',
      description: 'Vote on extending a bid to Marcus Williams.',
      status: 'closed',
      voting_method: 'supermajority',
      vote_privacy: 'private',
      lifecycle: 'archived',
      allow_abstain: true,
      opens_at: termDate(6),
      closes_at: termDate(7),
      quorum: 3,
      term_id: termId,
    },
  ]
  const { error: pollErr } = await supabase.from('polls').upsert(polls, { onConflict: 'id' })
  if (pollErr) throw new Error(`polls: ${pollErr.message}`)
  console.log(`  ${polls.length} polls upserted`)

  // Link bid poll to prospect
  await supabase.from('prospects').update({ poll_id: ID.pollBidMarcus }).eq('id', ID.prospMarcus)

  // Poll options
  const pollOptions = [
    { id: ID.optBudgetYes, poll_id: ID.pollBudgetRatify, label: 'Approve', sort_order: 0 },
    { id: ID.optBudgetNo, poll_id: ID.pollBudgetRatify, label: 'Reject', sort_order: 1 },
    {
      id: ID.optMascotDog,
      poll_id: ID.pollMascot,
      label: 'Golden Retriever',
      description: 'Friendly, loyal — represents brotherhood',
      sort_order: 0,
    },
    {
      id: ID.optMascotEagle,
      poll_id: ID.pollMascot,
      label: 'Bald Eagle',
      description: 'Majestic, strong — represents ambition',
      sort_order: 1,
    },
    {
      id: ID.optMascotBear,
      poll_id: ID.pollMascot,
      label: 'Grizzly Bear',
      description: 'Powerful, protective — represents strength',
      sort_order: 2,
    },
    { id: ID.optBidYes, poll_id: ID.pollBidMarcus, label: 'Yes — Extend Bid', sort_order: 0 },
    { id: ID.optBidNo, poll_id: ID.pollBidMarcus, label: 'No', sort_order: 1 },
  ]
  const { error: optErr } = await supabase
    .from('poll_options')
    .upsert(pollOptions, { onConflict: 'id' })
  if (optErr) throw new Error(`poll_options: ${optErr.message}`)
  console.log(`  ${pollOptions.length} poll options upserted`)

  // Poll participants & votes for closed polls
  const participants = [
    { poll_id: ID.pollMascot, person_id: adminId },
    { poll_id: ID.pollMascot, person_id: officerId },
    { poll_id: ID.pollMascot, person_id: memberId },
    { poll_id: ID.pollBidMarcus, person_id: adminId },
    { poll_id: ID.pollBidMarcus, person_id: officerId },
    { poll_id: ID.pollBidMarcus, person_id: memberId },
    { poll_id: ID.pollBudgetRatify, person_id: adminId },
    { poll_id: ID.pollBudgetRatify, person_id: officerId },
    { poll_id: ID.pollBudgetRatify, person_id: memberId },
  ]

  for (const p of participants) {
    const { data: existing } = await supabase
      .from('poll_participants')
      .select('id')
      .eq('poll_id', p.poll_id)
      .eq('person_id', p.person_id)
      .maybeSingle()

    if (!existing) {
      await supabase.from('poll_participants').insert(p)
    }
  }
  console.log(`  ${participants.length} participants ensured`)

  // Cast votes on closed polls
  const votesToCast = [
    { poll_id: ID.pollMascot, person_id: adminId, vote_data: { option_id: ID.optMascotEagle } },
    { poll_id: ID.pollMascot, person_id: officerId, vote_data: { option_id: ID.optMascotEagle } },
    { poll_id: ID.pollMascot, person_id: memberId, vote_data: { option_id: ID.optMascotDog } },
    { poll_id: ID.pollBidMarcus, person_id: adminId, vote_data: { option_id: ID.optBidYes } },
    { poll_id: ID.pollBidMarcus, person_id: officerId, vote_data: { option_id: ID.optBidYes } },
    { poll_id: ID.pollBidMarcus, person_id: memberId, vote_data: { option_id: ID.optBidYes } },
  ]

  for (const v of votesToCast) {
    const { data: existing } = await supabase
      .from('votes')
      .select('id')
      .eq('poll_id', v.poll_id)
      .eq('person_id', v.person_id)
      .maybeSingle()

    if (!existing) {
      await supabase.from('votes').insert(v)
    }
  }
  console.log(`  ${votesToCast.length} votes ensured`)

  // ── 6. Housing ───────────────────────────────────────────────────────────
  console.log('--- Housing ---')
  const { error: facErr } = await supabase.from('facilities').upsert(
    [
      {
        id: ID.facChapterHouse,
        organization_id: orgId,
        managed_by_group_id: groupId,
        name: 'Chapter House',
        street_address: '742 University Avenue',
        city: 'Collegetown',
        state: 'ST',
        zip_code: '12345',
      },
    ],
    { onConflict: 'id' }
  )
  if (facErr) throw new Error(`facilities: ${facErr.message}`)
  console.log('  1 facility upserted')

  const rooms = [
    {
      id: ID.roomA101,
      facility_id: ID.facChapterHouse,
      name: 'Room 101',
      capacity: 2,
      floor: '1',
      room_number: '101',
      type: 'double',
    },
    {
      id: ID.roomA102,
      facility_id: ID.facChapterHouse,
      name: 'Room 102',
      capacity: 1,
      floor: '1',
      room_number: '102',
      type: 'single',
    },
    {
      id: ID.roomA103,
      facility_id: ID.facChapterHouse,
      name: 'Room 103',
      capacity: 2,
      floor: '1',
      room_number: '103',
      type: 'double',
    },
    {
      id: ID.roomB201,
      facility_id: ID.facChapterHouse,
      name: 'Room 201',
      capacity: 2,
      floor: '2',
      room_number: '201',
      type: 'double',
    },
    {
      id: ID.roomB202,
      facility_id: ID.facChapterHouse,
      name: 'Room 202',
      capacity: 1,
      floor: '2',
      room_number: '202',
      type: 'single',
    },
    {
      id: ID.roomCommon,
      facility_id: ID.facChapterHouse,
      name: 'Common Area',
      capacity: null,
      floor: '1',
      room_number: null,
      type: 'common',
    },
  ]
  const { error: roomErr } = await supabase.from('rooms').upsert(rooms, { onConflict: 'id' })
  if (roomErr) throw new Error(`rooms: ${roomErr.message}`)
  console.log(`  ${rooms.length} rooms upserted`)

  // Room assignments for officer and member
  const assignments = [
    { room_id: ID.roomA101, member_id: officerId, term_id: termId, starts_on: termStart },
    { room_id: ID.roomA102, member_id: memberId, term_id: termId, starts_on: termStart },
  ]

  for (const a of assignments) {
    const { data: existing } = await supabase
      .from('room_assignments')
      .select('id')
      .eq('room_id', a.room_id)
      .eq('member_id', a.member_id)
      .eq('term_id', a.term_id)
      .maybeSingle()

    if (!existing) {
      await supabase.from('room_assignments').insert(a)
    }
  }
  console.log(`  ${assignments.length} room assignments ensured`)

  // ── 7. Budgets ───────────────────────────────────────────────────────────
  console.log('--- Budgets ---')
  const { error: budErr } = await supabase.from('budgets').upsert(
    [
      {
        id: ID.budgetFall,
        group_id: groupId,
        term_id: termId,
        created_by: adminId,
        title: `${activeTerm.name} Chapter Budget`,
        status: 'approved',
        approved_by: adminId,
        approved_at: termDate(25),
      },
    ],
    { onConflict: 'id' }
  )
  if (budErr) throw new Error(`budgets: ${budErr.message}`)
  console.log('  1 budget upserted')

  const proposals = [
    {
      id: ID.proposalSocial,
      budget_id: ID.budgetFall,
      submitted_by: officerId,
      status: 'submitted',
      notes: 'Chapter operating budget — social events, operations, and maintenance.',
      submitted_at: termDate(18),
    },
  ]
  const { error: propErr } = await supabase
    .from('budget_proposals')
    .upsert(proposals, { onConflict: 'id' })
  if (propErr) throw new Error(`budget_proposals: ${propErr.message}`)
  console.log(`  ${proposals.length} proposals upserted`)

  const lineItems = [
    // Events
    {
      proposal_id: ID.proposalSocial,
      description: 'Fall Formal venue rental',
      amount: 2500.0,
      category: 'events',
      display_order: 0,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Fall Formal catering',
      amount: 1800.0,
      category: 'events',
      display_order: 1,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Mixer supplies (3 mixers)',
      amount: 450.0,
      category: 'events',
      display_order: 2,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Homecoming tailgate',
      amount: 600.0,
      category: 'events',
      display_order: 3,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Chapter T-shirts',
      amount: 350.0,
      category: 'merchandise',
      display_order: 4,
    },
    // Operations
    {
      proposal_id: ID.proposalSocial,
      description: 'House cleaning service (monthly)',
      amount: 1200.0,
      category: 'maintenance',
      display_order: 5,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Utilities (electricity, water, internet)',
      amount: 3000.0,
      category: 'utilities',
      display_order: 6,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Kitchen supplies & groceries',
      amount: 800.0,
      category: 'supplies',
      display_order: 7,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Lawn care & snow removal',
      amount: 450.0,
      category: 'maintenance',
      display_order: 8,
    },
    {
      proposal_id: ID.proposalSocial,
      description: 'Insurance premium',
      amount: 1500.0,
      category: 'insurance',
      display_order: 9,
    },
  ]

  // Line items don't have deterministic IDs, so check by proposal + description
  for (const li of lineItems) {
    const { data: existing } = await supabase
      .from('budget_line_items')
      .select('id')
      .eq('proposal_id', li.proposal_id)
      .eq('description', li.description)
      .maybeSingle()

    if (!existing) {
      await supabase.from('budget_line_items').insert(li)
    }
  }
  console.log(`  ${lineItems.length} line items ensured`)

  // ── 8. Reimbursements ────────────────────────────────────────────────────
  console.log('--- Reimbursements ---')
  const reimbursements = [
    {
      id: ID.reimbPizza,
      group_id: groupId,
      submitted_by: memberId,
      description: 'Pizza for study hours (3 large pies from Dominos)',
      amount: 45.0,
      occurred_on: termDateOnly(10),
      status: 'approved',
      term_id: termId,
      approved_by: adminId,
      approved_at: termDate(12),
    },
    {
      id: ID.reimbSupplies,
      group_id: groupId,
      submitted_by: officerId,
      description: 'Cleaning supplies for house — mops, trash bags, disinfectant',
      amount: 67.25,
      occurred_on: termDateOnly(8),
      status: 'reimbursed',
      term_id: termId,
      approved_by: adminId,
      approved_at: termDate(9),
      resolved_by: adminId,
      resolved_at: termDate(15),
    },
    {
      id: ID.reimbVenue,
      group_id: groupId,
      submitted_by: officerId,
      description: 'Deposit for Fall Formal venue (Grand Ballroom)',
      amount: 500.0,
      occurred_on: termDateOnly(20),
      status: 'submitted',
      term_id: termId,
    },
  ]
  const { error: reimbErr } = await supabase
    .from('reimbursements')
    .upsert(reimbursements, { onConflict: 'id' })
  if (reimbErr) throw new Error(`reimbursements: ${reimbErr.message}`)
  console.log(`  ${reimbursements.length} reimbursements upserted`)

  // ── Done ─────────────────────────────────────────────────────────────────
  console.log('\n--- Done! ---')
  console.log('Seeded data summary:')
  console.log('  Event categories: 4 (Meeting, Social, Philanthropy, Rush)')
  console.log('  Events: 8 (meetings, socials, rush, philanthropy)')
  console.log('  Requirements: 4 (dues, service hours, study hours, attendance)')
  console.log('  Prospects: 5 (various statuses + feedback + attendance)')
  console.log('  Polls: 3 (budget ratification, mascot vote, bid vote)')
  console.log('  Housing: 1 facility, 6 rooms, 2 assignments')
  console.log('  Budgets: 1 budget, 1 proposal, 10 line items')
  console.log('  Reimbursements: 3 (pending, approved, paid)')
  console.log('\nTest at: /tn-tc/chapter/*')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
