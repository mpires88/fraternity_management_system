/**
 * Officer transition notes (Phase 26.3): what the holder of an office
 * leaves for whoever holds it next, one note per term. Pure.
 */

export type TransitionNote = {
  id: string
  position_id: string
  term_id: string
  term_name: string
  /** first day of the term, for ordering */
  term_starts_on: string
  body: string
  updated_at: string
  updated_by_name: string | null
}

export type TransitionOffice = {
  position_id: string
  title: string
  /** the term the viewer may write for right now; null = read only */
  writable_term_id: string | null
  writable_term_name: string | null
}

export type OfficeNotes = TransitionOffice & {
  /** the viewer's own note for the writable term, if started */
  draft: TransitionNote | null
  /** every other note, newest term first */
  history: TransitionNote[]
}

export const TRANSITION_NOTE_MAX = 20000

/** Each office with its notes; offices the viewer can write for come first. */
export function notesByOffice(offices: TransitionOffice[], notes: TransitionNote[]): OfficeNotes[] {
  return offices
    .map((o) => {
      const mine = notes
        .filter((n) => n.position_id === o.position_id)
        .sort((a, b) => (a.term_starts_on < b.term_starts_on ? 1 : -1))
      return {
        ...o,
        draft: mine.find((n) => n.term_id === o.writable_term_id) ?? null,
        history: mine.filter((n) => n.term_id !== o.writable_term_id),
      }
    })
    .sort((a, b) => Number(b.writable_term_id !== null) - Number(a.writable_term_id !== null))
}
