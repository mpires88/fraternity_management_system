import { describe, expect, it } from 'vitest'
import {
  countedResult,
  countLine,
  type Motion,
  type MotionDraft,
  motionPasses,
  motionProblem,
  motionRecorded,
  motionSentence,
  openVotes,
} from './motions'

const motion = (over: Partial<Motion> = {}): Motion => ({
  title: 'Buy a grill',
  wording: null,
  moved_by: null,
  moved_by_name: null,
  seconded_by: null,
  seconded_by_name: null,
  how: 'voice',
  passing: 'majority',
  votes_for: null,
  votes_against: null,
  votes_abstain: null,
  result: null,
  vote_open: false,
  secret: false,
  ballots: null,
  in_the_room: null,
  i_voted: false,
  ...over,
})

const draft = (over: Partial<MotionDraft> = {}): MotionDraft => ({
  wording: '',
  movedBy: null,
  secondedBy: null,
  how: 'voice',
  passing: 'majority',
  votesFor: '',
  votesAgainst: '',
  votesAbstain: '',
  result: null,
  ...over,
})

describe('motionPasses', () => {
  it('needs more for than against for a majority', () => {
    expect(motionPasses(5, 5, 'majority')).toBe(false)
    expect(motionPasses(6, 5, 'majority')).toBe(true)
    expect(motionPasses(0, 0, 'majority')).toBe(false)
  })
  it('needs twice as many for as against for two thirds', () => {
    expect(motionPasses(10, 5, 'two_thirds')).toBe(true)
    expect(motionPasses(9, 5, 'two_thirds')).toBe(false)
    expect(motionPasses(0, 0, 'two_thirds')).toBe(false)
  })
})

describe('countLine', () => {
  it('leaves out abstentions when there are none', () => {
    expect(countLine(motion({ votes_for: 20, votes_against: 9, votes_abstain: 0 }))).toBe(
      '20 for, 9 against'
    )
    expect(countLine(motion({ votes_for: 20, votes_against: 9, votes_abstain: 2 }))).toBe(
      '20 for, 9 against, 2 abstained'
    )
    expect(countLine(motion())).toBeNull()
  })
})

describe('motionSentence', () => {
  it('reads a counted vote', () => {
    expect(
      motionSentence(
        motion({
          moved_by_name: 'Al',
          seconded_by_name: 'Bo',
          how: 'counted',
          votes_for: 20,
          votes_against: 9,
          votes_abstain: 2,
          result: 'adopted',
        })
      )
    ).toBe('Moved by Al, seconded by Bo. Adopted: 20 for, 9 against, 2 abstained.')
  })
  it('reads a voice vote, a tabled motion and a secret two-thirds ballot', () => {
    expect(motionSentence(motion({ moved_by_name: 'Al', result: 'adopted' }))).toBe(
      'Moved by Al. Adopted by voice vote.'
    )
    expect(motionSentence(motion({ result: 'tabled' }))).toBe('Tabled.')
    expect(
      motionSentence(
        motion({
          how: 'app',
          secret: true,
          passing: 'two_thirds',
          votes_for: 9,
          votes_against: 5,
          votes_abstain: 0,
          result: 'failed',
        })
      )
    ).toBe('Failed (two thirds needed): 9 for, 5 against, by secret ballot.')
  })
  it('says when voting is open', () => {
    expect(motionSentence(motion({ vote_open: true, how: 'app' }))).toBe('Voting is open.')
  })
})

describe('motionProblem and countedResult', () => {
  it('wants both numbers of a hand count', () => {
    expect(motionProblem(draft({ how: 'counted', votesFor: '3' }))).toMatch(/for and against/)
    expect(motionProblem(draft({ how: 'counted', votesFor: '3', votesAgainst: '1' }))).toBeNull()
    expect(
      motionProblem(draft({ how: 'counted', votesFor: '3', votesAgainst: '1', votesAbstain: 'x' }))
    ).toMatch(/whole number/)
  })
  it('refuses the same mover and seconder', () => {
    expect(motionProblem(draft({ movedBy: 'a', secondedBy: 'a' }))).toMatch(/second/)
  })
  it('works out the result of a count', () => {
    expect(countedResult(draft({ votesFor: '3', votesAgainst: '1' }))).toBe('adopted')
    expect(countedResult(draft({ votesFor: '3', votesAgainst: '2', passing: 'two_thirds' }))).toBe(
      'failed'
    )
    expect(countedResult(draft({ votesFor: '3' }))).toBeNull()
  })
})

describe('motionRecorded and openVotes', () => {
  it('knows an empty motion from a recorded one', () => {
    expect(motionRecorded(undefined)).toBe(false)
    expect(motionRecorded(motion())).toBe(false)
    expect(motionRecorded(motion({ result: 'tabled' }))).toBe(true)
  })
  it('lists the open votes', () => {
    expect(
      openVotes({
        in_the_room: true,
        present: [],
        motions: { a: motion({ vote_open: true }), b: motion() },
      }).map(([id]) => id)
    ).toEqual(['a'])
    expect(openVotes(null)).toEqual([])
  })
})
