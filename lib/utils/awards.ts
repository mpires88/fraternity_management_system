/**
 * Awards (Phase 26.2): a group's own list of award names, and who
 * received each one in which year. Pure.
 */

export type AwardSource = 'chapter' | 'national'

export type AwardType = {
  id: string
  name: string
  source: AwardSource
  description: string | null
  /** retired names stay for the awards already given */
  archived: boolean
}

export type Award = {
  id: string
  award_type_id: string
  name: string
  source: AwardSource
  /** null = the group itself received it */
  person_id: string | null
  person_name: string | null
  year: number
  note: string | null
}

export type AwardOffice = {
  id: string
  title: string
  /** the presiding officer can always give awards */
  presiding: boolean
  can_give_awards: boolean
}

/** "From national", or "From the chapter" in the group's own word for itself. */
export function sourceLabel(source: AwardSource, groupWord = 'chapter'): string {
  return source === 'national' ? 'From national' : `From the ${groupWord}`
}

/** Newest year first; inside a year, the group's own awards, then people by name. */
export function awardsByYear(awards: Award[]): { year: number; awards: Award[] }[] {
  const years = new Map<number, Award[]>()
  for (const a of awards) years.set(a.year, [...(years.get(a.year) ?? []), a])
  return [...years.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, list]) => ({
      year,
      awards: list.sort(
        (a, b) =>
          Number(a.person_id !== null) - Number(b.person_id !== null) ||
          a.name.localeCompare(b.name) ||
          (a.person_name ?? '').localeCompare(b.person_name ?? '')
      ),
    }))
}

/** One person's awards, newest first. */
export function sortPersonAwards(awards: Award[]): Award[] {
  return [...awards].sort((a, b) => b.year - a.year || a.name.localeCompare(b.name))
}

/** Award names for a picker: those in use, by name. */
export function activeAwardTypes(types: AwardType[]): AwardType[] {
  return types.filter((t) => !t.archived).sort((a, b) => a.name.localeCompare(b.name))
}

/** Why an award cannot be recorded, or null. */
export function awardProblem(
  input: { award_type_id: string; year: number },
  thisYear: number
): string | null {
  if (!input.award_type_id) return 'Choose the award.'
  if (!Number.isInteger(input.year) || input.year < 1850) return 'Enter the year.'
  if (input.year > thisYear + 1) return 'That year is too far ahead.'
  return null
}
