/**
 * Motions and their votes at a meeting (Phase 21.4). Pure: no database access.
 */

export type MotionHow = 'voice' | 'counted' | 'app'
export type MotionPassing = 'majority' | 'two_thirds'
export type MotionResult = 'adopted' | 'failed' | 'tabled' | 'withdrawn'

export type Motion = {
  /** the agenda item's title */
  title: string
  wording: string | null
  moved_by: string | null
  moved_by_name: string | null
  seconded_by: string | null
  seconded_by_name: string | null
  how: MotionHow
  passing: MotionPassing
  votes_for: number | null
  votes_against: number | null
  votes_abstain: number | null
  result: MotionResult | null
  /** members can vote in the app right now */
  vote_open: boolean
  secret: boolean
  /** ballots cast so far and members in the room; only for whoever runs the vote */
  ballots: number | null
  in_the_room: number | null
  i_voted: boolean
}

export type MeetingMotions = {
  /** the viewer is marked present and has not left */
  in_the_room: boolean
  /** members marked present, to pick the mover and seconder from; writers only */
  present: { id: string; name: string }[]
  /** agenda item id → its motion */
  motions: Record<string, Motion>
}

export const MAX_MOTION_WORDING = 2000

export const HOW_LABELS: Record<MotionHow, string> = {
  voice: 'By voice or without objection',
  counted: 'Counted by hand',
  app: 'Vote in the app',
}

export const PASSING_LABELS: Record<MotionPassing, string> = {
  majority: 'A majority',
  two_thirds: 'Two thirds',
}

export const RESULT_LABELS: Record<MotionResult, string> = {
  adopted: 'Adopted',
  failed: 'Failed',
  tabled: 'Tabled',
  withdrawn: 'Withdrawn',
}

/**
 * Does the vote pass. Abstentions count neither way: a majority is more for
 * than against, two thirds is at least twice as many for as against. The
 * database works it out the same way (`motion_passes`).
 */
export function motionPasses(votesFor: number, votesAgainst: number, passing: MotionPassing) {
  return passing === 'two_thirds'
    ? votesFor > 0 && votesFor >= 2 * votesAgainst
    : votesFor > votesAgainst
}

/** "20 for, 9 against, 2 abstained", or null when no count was taken. */
export function countLine(m: Pick<Motion, 'votes_for' | 'votes_against' | 'votes_abstain'>) {
  if (m.votes_for === null || m.votes_against === null) return null
  const parts = [`${m.votes_for} for`, `${m.votes_against} against`]
  if (m.votes_abstain) parts.push(`${m.votes_abstain} abstained`)
  return parts.join(', ')
}

/** Has anything been recorded about this motion. */
export function motionRecorded(m: Motion | undefined): m is Motion {
  return Boolean(
    m && (m.result || m.moved_by || m.seconded_by || m.wording?.trim() || m.votes_for !== null)
  )
}

/**
 * How a motion reads in the minutes:
 * "Moved by A, seconded by B. Adopted by two thirds: 20 for, 9 against (secret ballot)."
 */
export function motionSentence(m: Motion): string {
  const out: string[] = []
  const movers = [
    m.moved_by_name && `Moved by ${m.moved_by_name}`,
    m.seconded_by_name &&
      (m.moved_by_name ? `seconded by ${m.seconded_by_name}` : `Seconded by ${m.seconded_by_name}`),
  ].filter(Boolean)
  if (movers.length > 0) out.push(`${movers.join(', ')}.`)
  if (m.vote_open) {
    out.push('Voting is open.')
    return out.join(' ')
  }
  const count = countLine(m)
  if (m.result) {
    let line = RESULT_LABELS[m.result]
    if (count) {
      if (m.passing === 'two_thirds' && (m.result === 'adopted' || m.result === 'failed')) {
        line += ' (two thirds needed)'
      }
      line += `: ${count}`
      if (m.how === 'app' && m.secret) line += ', by secret ballot'
    } else if (m.result === 'adopted' || m.result === 'failed') {
      line += ' by voice vote'
    }
    out.push(`${line}.`)
  } else if (count) {
    out.push(`${count}.`)
  }
  return out.join(' ')
}

export type MotionDraft = {
  wording: string
  movedBy: string | null
  secondedBy: string | null
  how: MotionHow
  passing: MotionPassing
  votesFor: string
  votesAgainst: string
  votesAbstain: string
  result: MotionResult | null
}

const wholeNumber = (text: string) => /^\d{1,5}$/.test(text.trim())

/** What is wrong with a motion before it is saved, or null. */
export function motionProblem(d: MotionDraft): string | null {
  if (d.wording.trim().length > MAX_MOTION_WORDING) {
    return `Keep the wording to ${MAX_MOTION_WORDING} characters`
  }
  if (d.movedBy && d.movedBy === d.secondedBy) return 'The mover cannot second their own motion'
  if (d.how === 'counted') {
    if (!wholeNumber(d.votesFor) || !wholeNumber(d.votesAgainst)) {
      return 'Enter how many voted for and against'
    }
    if (d.votesAbstain.trim() && !wholeNumber(d.votesAbstain)) {
      return 'Abstentions must be a whole number'
    }
  }
  return null
}

/** The result a hand count gives, or null until both numbers are in. */
export function countedResult(d: MotionDraft): MotionResult | null {
  if (!wholeNumber(d.votesFor) || !wholeNumber(d.votesAgainst)) return null
  return motionPasses(Number(d.votesFor), Number(d.votesAgainst), d.passing) ? 'adopted' : 'failed'
}

/** The motions members can vote on right now, as [item id, motion]. */
export function openVotes(motions: MeetingMotions | null | undefined): [string, Motion][] {
  return Object.entries(motions?.motions ?? {}).filter(([, m]) => m.vote_open)
}
