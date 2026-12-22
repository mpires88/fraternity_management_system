/**
 * Confirmed entries (Phase 20.7): for a requirement counted in entries
 * ("10 hours", "interview 10 brothers"), who confirms each entry a member
 * logs. Pure: the database enforces all of it (migration 20261221000013).
 */

export type EntryConfirmation = 'none' | 'runners' | 'named_member'

export const ENTRY_CONFIRMATION_OPTIONS: {
  value: EntryConfirmation
  label: string
  help: string
}[] = [
  {
    value: 'runners',
    label: 'The people who run it',
    help: 'Each entry waits for an officer who runs this requirement.',
  },
  {
    value: 'named_member',
    label: 'The other member',
    help: 'The member names who they did it with, and that person confirms it.',
  },
  {
    value: 'none',
    label: 'Nobody',
    help: 'Entries count as soon as they are logged.',
  },
]

export function entryConfirmation(value: unknown): EntryConfirmation {
  return value === 'none' || value === 'named_member' ? value : 'runners'
}

/** One line for a requirement's summary; null for the usual officer check. */
export function entryConfirmationSummary(
  confirmation: EntryConfirmation,
  countEachPersonOnce: boolean
): string | null {
  if (confirmation === 'none') return 'Entries count as soon as they are logged'
  if (confirmation === 'named_member') {
    return countEachPersonOnce
      ? 'The other member confirms each entry · each person counts once'
      : 'The other member confirms each entry'
  }
  return null
}

type EntryLike = {
  approved_by: string | null
  approved_by_name?: string | null
  with_person_id: string | null
  with_person_name?: string | null
}

export type EntryState = {
  /** Does it count toward the target yet. */
  counts: boolean
  /** Short tag for the row; null when there is nothing worth saying. */
  label: string | null
}

/** Where one logged entry stands, in the words the member reads. */
export function entryState(entry: EntryLike): EntryState {
  const named = entry.with_person_id !== null
  const who = entry.with_person_name || 'the other member'
  if (entry.approved_by === null) {
    return {
      counts: false,
      label: named ? `Waiting for ${who} to confirm` : 'Waiting for an officer',
    }
  }
  if (!named) return { counts: true, label: null }
  if (entry.approved_by === entry.with_person_id) {
    return { counts: true, label: `Confirmed by ${who}` }
  }
  return {
    counts: true,
    label: entry.approved_by_name
      ? `Confirmed by ${entry.approved_by_name} for ${who}`
      : `Confirmed for ${who}`,
  }
}

/**
 * Unconfirmed entries, split by who they wait on: the officers who run the
 * requirement, or the member named on the entry.
 */
export function splitWaitingEntries<T extends { with_person_id: string | null }>(
  entries: T[]
): { forOfficers: T[]; forNamed: T[] } {
  return {
    forOfficers: entries.filter((e) => e.with_person_id === null),
    forNamed: entries.filter((e) => e.with_person_id !== null),
  }
}

/** "3 interviews with Sam Okafor", "2.5 hours". */
export function entryAmountLabel(
  amount: number,
  unit: string | null,
  withPersonName?: string | null
): string {
  const word = unit || 'units'
  // "1 interviews" reads wrong: drop the plural for exactly one.
  const base = `${amount} ${amount === 1 && word.length > 2 && word.endsWith('s') ? word.slice(0, -1) : word}`
  return withPersonName ? `${base} with ${withPersonName}` : base
}
