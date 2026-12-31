import { Task, type Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { ForAgent } from './for-agent.ts'
import { Wording } from './wording.ts'

const agent = 'mender-1'
const take = { does: 'take', agent } as const
const question = { words: 'Which mirror?', choices: ['Ours', 'The\nother'], pick: 0 }
const ask = { does: 'ask', agent, question } as const

const after = (asks: Task['asks'], ...acts: Act[]): Task =>
  acts.reduce(
    (task, act) => {
      const outcome = Task.after(task, act, 1)
      if ('refused' in outcome) throw new Error(outcome.refused)
      return outcome.task
    },
    Task.put(asks, 0),
  )

// docs/specs/008-tasks/tasks.md, "The way in for agents"
describe('what an agent is told of its task', () => {
  it.each([
    [
      after('repair', take),
      'harbour/51 is yours. After an hour without a sign of life another agent may take it. End it with: reflex done harbour/51 <version>',
    ],
    [
      after('why', take),
      'harbour/51 is yours. After an hour without a sign of life another agent may take it. End it with: reflex answer harbour/51 <words>',
    ],
    [
      after('repair', take, ask),
      'Nobody has chosen yet. harbour/51 stays yours meanwhile, and no sign of life is asked of you.',
    ],
    [
      after('repair', take, ask, { does: 'choose', choice: 1 }),
      'Somebody chose "The other". harbour/51 is yours, and a sign of life is due within the hour.',
    ],
    [
      after('repair', take, { does: 'done', agent, version: '1.0.5' }),
      'harbour/51 is said to be repaired in 1.0.5. Reflex counts from now on whether that holds.',
    ],
    [
      after('why', take, { does: 'answer', agent, words: 'It grew.' }),
      'Your answer stands at harbour/51.',
    ],
    [
      after('repair', take, { does: 'give back', agent, why: 'No.' }),
      'harbour/51 waits for the next agent.',
    ],
    [after('repair', { does: 'take back' }), 'A person took harbour/51 off the queue.'],
  ])('is how it stands now', (task, words) => {
    expect(Wording.text(ForAgent.stands('harbour/51', task))).toBe(words)
  })

  // docs/specs/016-reports/reports.md, "The answer"
  it('is what the reporter reads, once it is for one', () => {
    const [tell, called] = ['It stays now.', 'harbour/reports/12']
    const done = after('report', take, { does: 'done', agent, version: '1.4.3', tell })
    const said = (task: Task, waitsFor?: string) =>
      Wording.text(ForAgent.stands(called, task, { waitsFor }))

    expect(said(after('report', take))).toBe(
      'harbour/reports/12 is yours. After an hour without a sign of life another agent may take it. End it with: reflex done harbour/reports/12 <version> --tell <words to its reporter>, or, when it will not be done: reflex decline harbour/reports/12 --tell <words>',
    )
    expect(said(done)).toBe(
      'The reporter of harbour/reports/12 reads your words now, for 1.4.3 is out.',
    )
    expect(said(done, '1.4.3')).toBe(
      'Your words are kept. The reporter of harbour/reports/12 reads them once 1.4.3 came out, of which nobody told Reflex yet. Name another version if that is the wrong one, with the same words.',
    )
    expect(said(after('report', take, { does: 'decline', agent, tell }))).toBe(
      'The reporter of harbour/reports/12 reads that it will not be done, and why.',
    )
  })

  it('is that nobody has chosen for as long as its question is open', () => {
    expect(ForAgent.isAsking(after('repair', take, ask))).toBe(true)
    expect(ForAgent.isAsking(after('repair', take))).toBe(false)
    expect(ForAgent.isAsking(after('repair'))).toBe(false)
    expect(ForAgent.isAsking(after('repair', take, ask, { does: 'choose', choice: 0 }))).toBe(false)
  })

  // The same, "How a task ends"
  it('names the version that came out meanwhile, when nobody heard of its own', () => {
    const task = after('repair', take, { does: 'done', agent, version: 'c7a8f08' })

    const taken = after('repair', take)
    expect(Wording.text(ForAgent.stands('harbour/51', taken, { tells: 1 }))).toContain(
      'reflex done harbour/51 <version> --tell <what is different for the people who wrote about it>',
    )
    expect(Wording.text(ForAgent.stands('harbour/51', task, { tells: 1 }))).toContain(
      ' Whoever wrote about it reads your words once it came out.',
    )
    expect(Wording.text(ForAgent.stands('harbour/51', task, { tells: 2 }))).toContain(
      ' The 2 people who wrote about it read your words once it came out.',
    )
    expect(Wording.text(ForAgent.stands('harbour/51', task, { newer: '9045f60' }))).toBe(
      'harbour/51 is said to be repaired in c7a8f08. Nobody told Reflex of that version yet, and 9045f60 came out since you took this. When that one has the repair too, name it instead, or its runs count as those without it: reflex done harbour/51 9045f60',
    )
  })
})
