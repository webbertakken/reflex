import type { ProblemInNews } from '@reflex/ledger'
import { Task, type Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { Fact } from './fact.ts'
import { Handover } from './handover.ts'
import { Thing } from './thing.ts'
import { Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

const now = Date.parse('2026-12-26T08:40:00Z')
const clock = Clock.at(now, 'UTC')
const agent = 'mender-1'

/** The choices under a problem that goes on, after so much was done about its task. */
const choicesAfter = (...acts: [ago: number, act: Act][]) => {
  const task = acts.reduce<Task>(
    (before, [ago, act]) => {
      const outcome = Task.after(before, act, now - ago)
      if ('refused' in outcome) throw new Error(outcome.refused)
      return outcome.task
    },
    Task.put('repair', now - 9 * HOUR),
  )
  const none = Array.from({ length: 24 }, () => 0)
  const problem: ProblemInNews = {
    number: 51,
    place: 'machine',
    step: 'unpack',
    called: null,
    harm: null,
    file: null,
    measured: null,
    sentence: null,
    first: now - 10 * HOUR,
    onlyCounted: false,
    errors: 9,
    versions: [],
    ranOn: [],
    spots: [],
    pages: [],
    standing: { state: task.state === 'waiting' ? 'waiting' : 'in hand' },
    task,
    wentByItself: false,
    closing: null,
    rate: { errors: 8, during: HOUR, silentFor: 0, goesOn: true },
    hours: { from: now - 24 * HOUR, came: none, missed: none },
  }
  return Thing.toLookAt({ project: 'harbour', problem }, clock).choices
}

const question = { words: 'Wait, or not?', choices: ['Wait', 'Go'], pick: 0 }

// tasks.md, "Onto the queue" and "Off the queue"
describe('what goes on without a person', () => {
  it('can be taken back until an agent has it', () => {
    expect(choicesAfter()).toMatchObject([{ says: 'Take it back', asks: { does: 'undo' } }])
    expect(choicesAfter([MINUTE, { does: 'take', agent }])).toBeUndefined()
  })

  it('can be taken back from an agent that gave no sign for an hour', () => {
    expect(choicesAfter([HOUR, { does: 'take', agent }])).toMatchObject([{ name: 'undo' }])
  })

  it('has a choice that can be taken back until its agent heard it', () => {
    const asked: [number, Act][] = [
      [5 * MINUTE, { does: 'take', agent }],
      [4 * MINUTE, { does: 'ask', agent, question }],
      [3 * MINUTE, { does: 'choose', choice: 1 }],
    ]

    expect(choicesAfter(...asked)).toMatchObject([
      { says: 'Take your choice back', asks: { does: 'choose', choice: '' } },
    ])
    expect(choicesAfter(...asked, [MINUTE, { does: 'alive', agent }])).toBeUndefined()
  })
})

describe('what the last 24 hours brought', () => {
  it.each([
    [1, 0, 'In the last 24 hours 1 error came.'],
    [9, 1, 'In the last 24 hours 9 errors came, and about 1 that was expected did not.'],
    [0, 1, 'In the last 24 hours about 1 error was expected, and none came.'],
    [0, 12, 'In the last 24 hours about 12 errors were expected, and none came.'],
  ])('is told in one sentence: %i came, and %i did not', (came, missed, says) => {
    expect(Wording.text(Handover.lately(came, missed))).toBe(says)
  })
})

describe('a fact', () => {
  it('says how it was counted, whichever it is', () => {
    expect(Fact.names).toContain('errors')
    for (const name of Fact.names) expect(Fact.how(name)).toMatch(/^[A-Z].+\.$/)
  })
})
