import type { ProblemInNews } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { inHand, now, problem, repairedIn } from './night.ts'
import { State } from './state.ts'

const task = repairedIn('1.0.5')
const question = { words: 'Wait?', choices: ['Yes', 'No'], pick: 0 }
const ofItsUser = { words: 'the disk is full', owner: 'user' } as const

// docs/specs/004-interface-design/parts.md, "The state"
describe('the state of a problem in a word', () => {
  it.each<[string, Partial<ProblemInNews>]>([
    ['Repair it?', {}],
    ['Answer it?', { standing: { state: 'in hand' }, task: inHand(question) }],
    ['Came back', { standing: { state: 'back', expected: 6, came: 9 }, task }],
    ['Waiting', { standing: { state: 'waiting' }, task: Task.put('repair', now) }],
    ['In repair', { standing: { state: 'in hand' }, task: inHand() }],
    ['Repaired', { standing: { state: 'repaired' }, task }],
    [
      'Proving',
      {
        standing: { state: 'being proven', expected: 1, thirds: 1, runs: 9, needed: 27, since: 0 },
        task,
      },
    ],
    ['Solved', { standing: { state: 'proven', expected: 6 }, task }],
    ['Counted', { standing: { state: 'only counted' }, onlyCounted: true }],
    ['User error', { sentence: ofItsUser }],
  ])('is "%s"', (word, about) => {
    expect(State.word(State.of(problem(51, about)))).toBe(word)
  })

  it('is that of its user, whatever a person chose about it before', () => {
    const about = { sentence: ofItsUser, standing: { state: 'only counted' } } as const

    expect(State.of(problem(51, about))).toBe('of its user')
  })
})
