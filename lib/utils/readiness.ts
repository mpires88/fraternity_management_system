/**
 * Readiness (Phase 20.9, PLAN decision 7): where each person stands across a
 * set of requirements — finished / excused and why / missing — and the
 * warning shown before someone's role or status is changed. Pure. Nothing
 * here blocks anything: "if the brothers approve someone without complete
 * obligations then that's their choice".
 */

export type ReadinessRequirement = {
  id: string
  title: string
  kind: string
  due_at: string | null
  amount_cents: number | null
  quota_target: number | null
  quota_unit: string | null
}

export type ReadinessAssignment = {
  id: string
  requirement_id: string
  person_id: string
  person_name: string
  status: string
  progress: number
  note: string | null
  verified_by_name: string | null
  /** Set when the item stopped applying to the person: it never counts. */
  voided_at: string | null
}

export type ReadinessItem = {
  requirement_id: string
  title: string
  /** missing only: how far along, e.g. "6 of 10 hours", "Waiting for an officer" */
  detail: string | null
  /** missing only: the due date has passed */
  overdue: boolean
  /** excused only */
  reason: string | null
  excused_by: string | null
}

export type ReadinessPerson = {
  person_id: string
  person_name: string
  finished: ReadinessItem[]
  excused: ReadinessItem[]
  missing: ReadinessItem[]
  total: number
  /** Nothing missing (finished or excused throughout). */
  ready: boolean
}

const dollars = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

/** How far along an unfinished item is. */
export function missingDetail(r: ReadinessRequirement, a: ReadinessAssignment): string | null {
  if (a.status === 'submitted') return 'Waiting for an officer to confirm'
  if (r.kind === 'payment' && r.amount_cents) {
    return `${dollars(a.progress)} of ${dollars(r.amount_cents)} paid`
  }
  if (r.kind === 'quota' && r.quota_target) {
    return `${a.progress} of ${r.quota_target} ${r.quota_unit ?? ''}`.trim()
  }
  if (r.kind === 'attendance_rate' && r.quota_target) {
    return `${Math.round(a.progress)}% so far, needs ${r.quota_target}%`
  }
  return null
}

/**
 * One row per person, in the order of the requirements given. Void items are
 * skipped, and so is anyone left with nothing. People with something missing
 * come first (most missing first), then by name.
 */
export function buildReadiness(
  requirements: ReadinessRequirement[],
  assignments: ReadinessAssignment[],
  now: Date = new Date()
): ReadinessPerson[] {
  const order = new Map(requirements.map((r, i) => [r.id, i]))
  const byId = new Map(requirements.map((r) => [r.id, r]))
  const people = new Map<string, ReadinessPerson>()

  const sorted = assignments
    .filter((a) => !a.voided_at && byId.has(a.requirement_id))
    .sort((a, b) => (order.get(a.requirement_id) ?? 0) - (order.get(b.requirement_id) ?? 0))

  for (const a of sorted) {
    const r = byId.get(a.requirement_id)
    if (!r) continue
    let p = people.get(a.person_id)
    if (!p) {
      p = {
        person_id: a.person_id,
        person_name: a.person_name,
        finished: [],
        excused: [],
        missing: [],
        total: 0,
        ready: true,
      }
      people.set(a.person_id, p)
    }
    const item: ReadinessItem = {
      requirement_id: r.id,
      title: r.title,
      detail: null,
      overdue: false,
      reason: null,
      excused_by: null,
    }
    p.total++
    if (a.status === 'complete') p.finished.push(item)
    else if (a.status === 'waived') {
      p.excused.push({ ...item, reason: a.note, excused_by: a.verified_by_name })
    } else {
      p.missing.push({
        ...item,
        detail: missingDetail(r, a),
        overdue: r.due_at !== null && new Date(r.due_at).getTime() < now.getTime(),
      })
      p.ready = false
    }
  }

  return [...people.values()].sort(
    (a, b) => b.missing.length - a.missing.length || a.person_name.localeCompare(b.person_name)
  )
}

export type ReadinessTotals = { people: number; ready: number; notReady: number }

export function readinessTotals(rows: ReadinessPerson[]): ReadinessTotals {
  const ready = rows.filter((r) => r.ready).length
  return { people: rows.length, ready, notReady: rows.length - ready }
}

/** "5 of 7 finished · 1 excused · 1 missing" */
export function readinessLine(p: ReadinessPerson): string {
  const parts = [`${p.finished.length} of ${p.total} finished`]
  if (p.excused.length > 0) parts.push(`${p.excused.length} excused`)
  if (p.missing.length > 0) parts.push(`${p.missing.length} missing`)
  return parts.join(' · ')
}

/** "Excused by Sam Ortiz: studying abroad" */
export function excusedReasonLine(item: ReadinessItem): string {
  const who = item.excused_by ? `Excused by ${item.excused_by}` : 'Excused'
  return item.reason ? `${who}: ${item.reason}` : who
}

/** One unfinished item, for the warning before a role or status change. */
export type UnfinishedItem = {
  requirement_id: string
  title: string
  program_name: string | null
  detail: string | null
}

/** "Alex has 2 unfinished items" — null when there is nothing to warn about. */
export function unfinishedHeadline(firstName: string, count: number): string | null {
  if (count <= 0) return null
  return `${firstName} has ${count} unfinished ${count === 1 ? 'item' : 'items'}`
}

/** The name used in the warning: what they go by, else the first word of the full name. */
export function warningName(fullName: string, preferred?: string | null): string {
  return preferred?.trim() || fullName.trim().split(/\s+/)[0] || 'This member'
}
