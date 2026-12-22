/**
 * Requests to join through a group's open link (Phase 24.2): scoring a
 * request against roster profiles nobody has signed in to. Pure: no
 * database access.
 *
 * The score only orders the candidates for the admin who decides. It never
 * approves anything by itself, and the person asking never sees it.
 */

export type JoinRequest = {
  id: string
  email: string
  full_name: string
  name_in_school: string | null
  grad_year: number | null
  old_school_email: string | null
  old_personal_email: string | null
  phone: string | null
  member_number: string | null
  initiation_year: number | null
  big_name: string | null
  note: string | null
  status: 'pending' | 'linked' | 'declined'
  matched_person_id: string | null
  decided_at: string | null
  created_at: string
}

/** A roster profile a request could be linked to. */
export type JoinCandidate = {
  person_id: string
  full_name: string
  first_name: string | null
  last_name: string | null
  preferred_name: string | null
  nickname: string | null
  school_email: string | null
  personal_email: string | null
  phone: string | null
  member_number: string | null
  expected_grad_year: number | null
  initiation_date: string | null
  big_name: string | null
}

export type JoinMatch = { candidate: JoinCandidate; score: number; reasons: string[] }

const lower = (s: string | null | undefined) => (s ?? '').trim().toLowerCase()
const words = (s: string | null | undefined) =>
  lower(s)
    .replace(/[^a-z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
/** Last ten digits, so "+1 (617) 555-0100" equals "617.555.0100". */
const digits = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '').slice(-10)
const memberNo = (s: string | null | undefined) => lower(s).replace(/^#/, '').replace(/^0+/, '')

/** Points for each kind of evidence, strongest first. */
export const JOIN_POINTS = {
  email: 50,
  memberNumber: 45,
  phone: 30,
  lastName: 20,
  gradYear: 15,
  firstName: 10,
  initiationYear: 10,
  bigName: 10,
} as const

export function scoreJoinMatch(request: JoinRequest, c: JoinCandidate): JoinMatch {
  let score = 0
  const reasons: string[] = []
  const add = (points: number, reason: string) => {
    score += points
    reasons.push(reason)
  }

  const theirEmails = new Set(
    [request.email, request.old_school_email, request.old_personal_email].map(lower).filter(Boolean)
  )
  if ([c.school_email, c.personal_email].map(lower).some((e) => e && theirEmails.has(e))) {
    add(JOIN_POINTS.email, 'An email matches the profile')
  }
  if (
    memberNo(request.member_number) &&
    memberNo(request.member_number) === memberNo(c.member_number)
  ) {
    add(JOIN_POINTS.memberNumber, 'Member number matches')
  }
  if (digits(request.phone).length >= 7 && digits(request.phone) === digits(c.phone)) {
    add(JOIN_POINTS.phone, 'Phone number matches')
  }

  const theirWords = new Set([...words(request.full_name), ...words(request.name_in_school)])
  const lastName = lower(c.last_name) || words(c.full_name).at(-1) || ''
  if (lastName && words(lastName).every((w) => theirWords.has(w))) {
    add(JOIN_POINTS.lastName, 'Last name matches')
  }
  const firsts = [c.first_name || words(c.full_name)[0], c.preferred_name, c.nickname]
    .map(lower)
    .filter(Boolean)
  // "Dan" for Daniel: a short form of at least three letters counts.
  const sameFirst = (f: string) =>
    [...theirWords].some(
      (w) => w === f || (Math.min(w.length, f.length) >= 3 && (w.startsWith(f) || f.startsWith(w)))
    )
  if (firsts.some(sameFirst)) add(JOIN_POINTS.firstName, 'First name matches')

  if (request.grad_year && c.expected_grad_year) {
    const gap = Math.abs(request.grad_year - c.expected_grad_year)
    if (gap === 0) add(JOIN_POINTS.gradYear, 'Graduation year matches')
    else if (gap === 1) add(Math.round(JOIN_POINTS.gradYear / 3), 'Graduation year is one off')
  }
  if (request.initiation_year && c.initiation_date?.startsWith(`${request.initiation_year}-`)) {
    add(JOIN_POINTS.initiationYear, 'Initiation year matches')
  }
  const bigLast = words(c.big_name).at(-1)
  if (bigLast && words(request.big_name).includes(bigLast)) {
    add(JOIN_POINTS.bigName, 'Big brother matches')
  }
  return { candidate: c, score, reasons }
}

/** Below this a profile shares too little to be worth showing (a near-miss year alone). */
export const JOIN_MIN_SCORE = 10

/** The likeliest profiles for a request, best first; none that share next to nothing. */
export function rankJoinMatches(
  request: JoinRequest,
  candidates: JoinCandidate[],
  limit = 3
): JoinMatch[] {
  return candidates
    .map((c) => scoreJoinMatch(request, c))
    .filter((m) => m.score >= JOIN_MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.candidate.full_name.localeCompare(b.candidate.full_name))
    .slice(0, limit)
}

export type MatchStrength = 'strong' | 'likely' | 'weak'

/** How to describe a score to the admin. A name alone is never more than weak. */
export function matchStrength(score: number): MatchStrength {
  if (score >= 60) return 'strong'
  if (score >= 35) return 'likely'
  return 'weak'
}

export const MATCH_LABEL: Record<MatchStrength, string> = {
  strong: 'Strong match',
  likely: 'Likely match',
  weak: 'Weak match',
}
