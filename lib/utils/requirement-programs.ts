/**
 * Phase 20.3 "Programs": a named set of requirements for a term, with
 * defaults for who it is for and who runs it, a firmness setting and an
 * optional "what finishing earns" label. Pure helpers for the screens.
 */

export type ProgramFirmness = 'flexible' | 'strict'

export const FIRMNESS: Record<ProgramFirmness, { label: string; help: string }> = {
  flexible: {
    label: 'Flexible',
    help: 'Ordinary obligations. The people who run it can adjust things as the term goes.',
  },
  strict: {
    label: 'Strict',
    help: 'Non-negotiable, like a new member program. Everyone sees it marked Strict.',
  },
}

/** One office or committee named to run a program. */
export type ProgramManager = {
  position_id: string | null
  subgroup_id: string | null
  name: string
}

export type ProgramRow = {
  id: string
  term_id: string
  name: string
  description: string | null
  firmness: ProgramFirmness
  earns_label: string | null
  assign_to: string
  audience_role_type_ids: string[] | null
  audience_status_ids: string[] | null
  audience_position_ids: string[] | null
  audience_subgroup_ids: string[] | null
  is_active: boolean
  managers: ProgramManager[]
}

export type ProgramSection<T> = {
  /** null = requirements that are not part of any program */
  program: ProgramRow | null
  items: T[]
}

/**
 * Sort requirements under their programs, in program-name order, with the
 * ones outside any program last. A requirement pointing at a program that is
 * not in the list (archived) falls into the last section. Programs with no
 * requirements are kept when `keepEmpty` is set (admins need somewhere to
 * add the first one).
 */
export function groupByProgram<T extends { id: string }>(
  items: T[],
  programIdByItem: Record<string, string | null | undefined>,
  programs: ProgramRow[],
  keepEmpty = false
): ProgramSection<T>[] {
  const sorted = [...programs].sort((a, b) => a.name.localeCompare(b.name))
  const known = new Set(sorted.map((p) => p.id))
  const sections: ProgramSection<T>[] = sorted.map((program) => ({
    program,
    items: items.filter((item) => programIdByItem[item.id] === program.id),
  }))
  const loose = items.filter((item) => {
    const programId = programIdByItem[item.id]
    return !programId || !known.has(programId)
  })
  const kept = sections.filter((s) => keepEmpty || s.items.length > 0)
  return loose.length > 0 || kept.length === 0 ? [...kept, { program: null, items: loose }] : kept
}

export type ProgramProgress = { program: ProgramRow; done: number; total: number }

/** "7 of 12" across each program a member has requirements in. */
export function programProgress(
  assignments: { requirement_id: string; status: string }[],
  programIdByRequirement: Record<string, string | null | undefined>,
  programs: ProgramRow[]
): ProgramProgress[] {
  return [...programs]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((program) => {
      const mine = assignments.filter(
        (a) => programIdByRequirement[a.requirement_id] === program.id
      )
      return {
        program,
        total: mine.length,
        done: mine.filter((a) => a.status === 'complete' || a.status === 'waived').length,
      }
    })
    .filter((p) => p.total > 0)
}

/**
 * Who runs a requirement: the offices and committees it names itself, or
 * its program's when it names none. Mirrors `requirement_effective_managers`
 * in the database.
 */
export function effectiveManagerNames(
  ownNames: string[],
  program: ProgramRow | null | undefined
): { names: string[]; fromProgram: boolean } {
  if (ownNames.length > 0) return { names: ownNames, fromProgram: false }
  const inherited = program?.managers.map((m) => m.name) ?? []
  return { names: inherited, fromProgram: inherited.length > 0 }
}
