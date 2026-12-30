/**
 * Chapter history (Phase 26.6): who held each office in every term, and
 * the awards of each year, on one timeline. Built from the officer
 * assignments and awards already recorded. Pure.
 */
import type { Award } from '@/lib/utils/awards'

export type PastOfficer = {
  assignment_id: string
  term_id: string
  term_name: string
  /** first day of the term */
  term_starts_on: string
  term_ends_on: string
  position_id: string
  title: string
  display_order: number | null
  person_id: string
  full_name: string
  is_acting: boolean
}

export type HistoryOffice = {
  position_id: string
  title: string
  holders: { assignment_id: string; person_id: string; full_name: string; is_acting: boolean }[]
}

export type HistoryTerm = {
  term_id: string
  name: string
  /** last day of the term: entries of a term that is over can be corrected */
  ends_on: string
  offices: HistoryOffice[]
}

export type HistoryYear = { year: number; terms: HistoryTerm[]; awards: Award[] }

const yearOf = (date: string) => Number(date.slice(0, 4))

/** Years newest first; inside a year the later term first, offices in the group's own order. */
export function buildHistory(officers: PastOfficer[], awards: Award[]): HistoryYear[] {
  const years = new Map<number, { terms: Map<string, PastOfficer[]>; awards: Award[] }>()
  const at = (year: number) => {
    let y = years.get(year)
    if (!y) {
      y = { terms: new Map(), awards: [] }
      years.set(year, y)
    }
    return y
  }
  for (const o of officers) {
    const terms = at(yearOf(o.term_starts_on)).terms
    terms.set(o.term_id, [...(terms.get(o.term_id) ?? []), o])
  }
  for (const a of awards) at(a.year).awards.push(a)

  return [...years.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, y]) => ({
      year,
      terms: [...y.terms.values()]
        .sort((a, b) => (a[0].term_starts_on < b[0].term_starts_on ? 1 : -1))
        .map((rows) => ({
          term_id: rows[0].term_id,
          name: rows[0].term_name,
          ends_on: rows[0].term_ends_on,
          offices: offices(rows),
        })),
      awards: y.awards.sort(
        (a, b) =>
          Number(a.person_id !== null) - Number(b.person_id !== null) ||
          a.name.localeCompare(b.name) ||
          (a.person_name ?? '').localeCompare(b.person_name ?? '')
      ),
    }))
}

function offices(rows: PastOfficer[]): HistoryOffice[] {
  const byOffice = new Map<string, PastOfficer[]>()
  for (const r of rows) byOffice.set(r.position_id, [...(byOffice.get(r.position_id) ?? []), r])
  return [...byOffice.values()]
    .sort(
      (a, b) =>
        (a[0].display_order ?? 9999) - (b[0].display_order ?? 9999) ||
        a[0].title.localeCompare(b[0].title)
    )
    .map((list) => ({
      position_id: list[0].position_id,
      title: list[0].title,
      holders: list
        .map(({ assignment_id, person_id, full_name, is_acting }) => ({
          assignment_id,
          person_id,
          full_name,
          is_acting,
        }))
        // one line per person, however the term's records were entered
        .filter((h, i, all) => all.findIndex((x) => x.person_id === h.person_id) === i)
        .sort((a, b) => a.full_name.localeCompare(b.full_name)),
    }))
}

/** "2019 to 2026 · 14 terms of officers · 23 awards" */
export function historySummary(years: HistoryYear[]): string {
  if (years.length === 0) return ''
  const terms = years.reduce((n, y) => n + y.terms.length, 0)
  const awards = years.reduce((n, y) => n + y.awards.length, 0)
  const first = years[years.length - 1].year
  const last = years[0].year
  return [
    first === last ? String(first) : `${first} to ${last}`,
    terms > 0 && `${terms} ${terms === 1 ? 'term' : 'terms'} of officers`,
    awards > 0 && `${awards} ${awards === 1 ? 'award' : 'awards'}`,
  ]
    .filter(Boolean)
    .join(' · ')
}
