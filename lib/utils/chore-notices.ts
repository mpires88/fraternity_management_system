import { formatInZone } from '@/lib/utils/dates'

/** One line from the chore timer: something to tell one person. */
export type ChoreTimerRow = {
  kind: 'coming' | 'open' | 'missed' | 'grabs'
  group_id: string
  person_id: string
  turn_id: string
  chore_name: string
  opens_at: string | null
  due_at: string
  closes_at: string
}

const TIME = { hour: 'numeric', minute: '2-digit' } as const
const DAY_TIME = { weekday: 'short', hour: 'numeric', minute: '2-digit' } as const

/** The words of a timed reminder, with times in the chapter's zone. */
export function choreTimerTitle(
  row: Pick<ChoreTimerRow, 'kind' | 'chore_name' | 'opens_at' | 'due_at' | 'closes_at'>,
  timeZone: string
): string {
  const due = formatInZone(row.due_at, timeZone, TIME)
  if (row.kind === 'coming') {
    return row.opens_at
      ? `Your chore: ${row.chore_name}, ${formatInZone(row.opens_at, timeZone, DAY_TIME)} to ${due}`
      : `Your chore: ${row.chore_name}, due ${formatInZone(row.due_at, timeZone, DAY_TIME)}`
  }
  if (row.kind === 'open') {
    return row.opens_at
      ? `${row.chore_name} is open now. Finish by ${due}.`
      : `${row.chore_name} is due by ${due}`
  }
  if (row.kind === 'missed') return `You missed ${row.chore_name}`
  return `${row.chore_name} is up for grabs until ${formatInZone(row.closes_at, timeZone, DAY_TIME)}`
}

export type ChoreNotice = {
  kind: ChoreTimerRow['kind']
  group_id: string
  person_id: string
  title: string
}

/**
 * Turn the timer's rows into notices. Offers are rolled up so a person gets
 * one notice per group however many chores opened at once.
 */
export function choreTimerNotices(
  rows: ChoreTimerRow[],
  zoneOf: (groupId: string) => string
): ChoreNotice[] {
  const out: ChoreNotice[] = []
  const offers = new Map<string, ChoreTimerRow[]>()
  for (const row of rows) {
    if (row.kind === 'grabs') {
      const key = `${row.group_id}:${row.person_id}`
      offers.set(key, [...(offers.get(key) ?? []), row])
      continue
    }
    out.push({
      kind: row.kind,
      group_id: row.group_id,
      person_id: row.person_id,
      title: choreTimerTitle(row, zoneOf(row.group_id)),
    })
  }
  for (const list of offers.values()) {
    const first = list[0]
    if (!first) continue
    out.push({
      kind: 'grabs',
      group_id: first.group_id,
      person_id: first.person_id,
      title:
        list.length === 1
          ? choreTimerTitle(first, zoneOf(first.group_id))
          : `${list.length} chores are up for grabs`,
    })
  }
  return out
}

/** A reason added to a notice, kept short. */
export function withReason(title: string, reason: string | null | undefined): string {
  const text = reason?.trim()
  if (!text) return title
  return `${title}: ${text.length > 120 ? `${text.slice(0, 117)}…` : text}`
}

/** What the people in a swap are told when the other brother answers. */
export function swapAnswerTitles(
  status: string,
  s: { chore_name: string; from_name: string; to_name: string }
): { asker: string | null; managers: string | null } {
  if (status === 'declined') {
    return { asker: `${s.to_name} declined your swap of ${s.chore_name}`, managers: null }
  }
  if (status === 'accepted') {
    return {
      asker: `${s.to_name} accepted your swap of ${s.chore_name}. It now waits for a house manager.`,
      managers: `A swap of ${s.chore_name} is waiting for your OK`,
    }
  }
  if (status === 'done') {
    return {
      asker: `${s.to_name} accepted. Your ${s.chore_name} turns have switched.`,
      managers: `${s.from_name} and ${s.to_name} swapped ${s.chore_name} turns`,
    }
  }
  return { asker: null, managers: null }
}
