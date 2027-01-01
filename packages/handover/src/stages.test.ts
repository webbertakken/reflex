import type { Did, ProblemWhole } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { clock, inHand, now, problem, repairedIn } from './night.ts'
import { Stages } from './stages.ts'
import { Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const agent = 'mender-1'

/** What was done, each at so many hours before now. */
const history = (...dids: readonly (readonly [number, Did])[]) =>
  dids.map(([hours, did]) => ({ at: now - hours * HOUR, did }))

const put = { does: 'put', byItself: false } as const
const take = { does: 'take', agent } as const

const wayOf = (about: Partial<ProblemWhole['problem']>, done: ProblemWhole['history'] = []) =>
  Stages.of(
    {
      problem: problem(51, about),
      history: done,
      whys: [],
      users: 'visits',
      written: [],
      wrote: [],
      notes: [],
    },
    clock,
  )

/** Each stage as a line: its name, its state, when, and what it says. */
const linesOf = (...asked: Parameters<typeof wayOf>): readonly string[] =>
  (wayOf(...asked)?.all ?? []).map(({ name, is, at, says }) =>
    [
      name,
      is,
      ...(at === null ? [] : [at]),
      ...(says.length === 0 ? [] : [Wording.text(says)]),
    ].join(' | '),
  )

const version = (name: string, hours: number, errors: number, runs: number) => ({
  version: { name, cameOut: now - hours * HOUR },
  errors,
  runs,
})

const versions = [version('1.0.3', 90, 188, 900), version('1.0.4', 3, 0, 300)]
const ranSince = { runs: 300, needed: 600, since: now - 3 * HOUR } as const
const proving = {
  versions,
  standing: { state: 'being proven', expected: 2, thirds: 1, ...ranSince },
  task: { ...repairedIn('1.0.4'), at: now - 4 * HOUR },
} as const
const acts = history([6, put], [5, take], [4, { does: 'done', agent, version: '1.0.4' }])

// docs/specs/004-interface-design/parts.md, "The way of a repair"
describe('the way of a repair', () => {
  it('is not there before anybody asked for it', () => {
    for (const state of ['new', 'only counted', 'closed'] as const)
      expect(wayOf({ standing: { state } })).toBeNull()
  })

  it('waits for an agent', () => {
    const waiting = {
      standing: { state: 'waiting' },
      task: Task.put('repair', now - HOUR),
    } as const
    const givenBack = { agent, why: 'I may not read the logs.' }
    const back = { asks: 'repair', state: 'waiting', since: now - HOUR, givenBack } as const

    expect(linesOf(waiting, history([1, put]))).toEqual([
      'Asked | done | 07:40 | A person asked for it.',
      'Waiting for an agent | alive | It has waited 1 hour for an agent that is free.',
      'Repaired | ahead',
      'Out | ahead',
      'Watched | ahead',
      'Proven | ahead',
    ])
    expect(linesOf({ ...waiting, task: back })[1]).toBe(
      'Waiting for an agent | alive | mender-1 gave it back 1 hour ago. The next agent that is free takes it.',
    )
    expect(linesOf(waiting, history([1, { ...put, byItself: true }]))[0]).toBe(
      'Asked | done | 07:40 | It went onto the queue by itself.',
    )
  })

  it('is in repair for as long as an agent has it', () => {
    const task = inHand()
    const silent = { ...task, ...(task.state === 'in hand' ? { lastSign: now - 2 * HOUR } : {}) }
    const working = { standing: { state: 'in hand' }, task } as const
    const question = { words: 'Wait?', choices: ['Yes', 'No'], pick: 0 }

    expect(linesOf(working, history([1.1, put], [1, take])).slice(1, 3)).toEqual([
      'Taken | done | 07:40 | mender-1 took it.',
      'In repair | alive | Its last sign came 1 minute ago.',
    ])
    expect(linesOf({ ...working, task: inHand(question) })[2]).toBe(
      'In repair | alive | Its agent goes on once you answered.',
    )
    expect(linesOf({ ...working, task: silent })[2]).toBe(
      'In repair | alive | Another agent may take it now.',
    )
  })

  it('comes out, is watched, and says when it is proven', () => {
    expect(linesOf({ ...proving, standing: { state: 'repaired' } }, acts).slice(2)).toEqual([
      'Repaired | done | 04:40 | Its agent said so, 1 hour after it took it.',
      'Out | done | 05:40 | In 1.0.4.',
      'Being watched | alive | Nobody ran it since, so nothing is known yet.',
      'Proven | ahead',
    ])
    expect(linesOf(proving, acts).slice(4)).toEqual([
      'Being watched | alive | Since 05:40.',
      'Proven | ahead | about 11:40',
    ])
    expect(wayOf(proving, acts)?.all[4]?.share).toBe(0.5)
  })

  it('says of later versions that they hold it as well', () => {
    const [one, two] = [version('1.0.5', 2, 0, 0), version('1.0.6', 1, 0, 0)]
    const outWith = (...later: (typeof one)[]) =>
      linesOf({ ...proving, versions: [...versions, ...later] }, acts)[3]

    expect(outWith(one)).toBe('Out | done | 05:40 | In 1.0.4 and the version after it.')
    expect(outWith(one, two)).toBe('Out | done | 05:40 | In 1.0.4 and the 2 versions after it.')
  })

  it('says of commits, which nobody knows by heart, how many versions hold it', () => {
    const its = '4f9e21c'
    const after = [{ ...version(its, 3, 0, 300) }, version('58d390b', 1, 0, 0)]
    const task = { ...repairedIn(its), at: now - 4 * HOUR }
    const outIn = (count: number) =>
      linesOf({ ...proving, versions: after.slice(0, count), task }, acts)

    expect(outIn(0)[2]).toBe(
      'Repaired and out | done | 04:40 | In a version that told nothing yet.',
    )
    expect(outIn(1)[3]).toBe('Out | done | 05:40 | In the last version.')
    expect(outIn(2)[3]).toBe('Out | done | 05:40 | In 2 versions by now.')
  })

  it.each([2.5, 3])(
    'is one stage where the version was out before its agent said so: %f',
    (hours) => {
      const task = { ...repairedIn('1.0.4'), at: now - hours * HOUR }

      expect(linesOf({ ...proving, task }, acts)[2]).toBe(
        'Repaired and out | done | 05:40 | In 1.0.4.',
      )
    },
  )

  it('begins no stage before the one above it, also where an older version holds it', () => {
    const task = { ...proving.task, at: now - HOUR }

    expect(linesOf({ ...proving, task }, history([2.5, put], [2, take])).slice(0, 5)).toEqual([
      'Out already | done | 05:40 | Before anybody asked. In 1.0.4.',
      'Asked | done | 06:10 | A person asked for it.',
      'Taken | done | 06:40 | mender-1 took it.',
      'Repaired | done | 07:40 | Its agent found that it was repaired already.',
      'Being watched | alive | Since 05:40.',
    ])
    expect(linesOf({ ...proving, task }, history([3.5, put], [2, take])).slice(0, 4)).toEqual([
      'Asked | done | 05:10 | A person asked for it.',
      'Out already | done | 05:40 | Before an agent took it. In 1.0.4.',
      'Taken | done | 06:40 | mender-1 took it.',
      'Repaired | done | 07:40 | Its agent found that it was repaired already.',
    ])
    expect(linesOf({ ...proving, task }, history([2, take]))[0]).toBe(
      'Asked | done | A person asked for it.',
    )
  })

  it('is watched by the hours alone where its errors come in no run', () => {
    const standing = { state: 'proven', expected: 9 } as const

    expect(linesOf({ ...proving, standing }, acts)[4]).toBe(
      'Watched | done | For 3 hours by now, in 300 runs.',
    )
    expect(linesOf({ ...proving, standing, isOutsideRuns: true }, acts)[4]).toBe(
      'Watched | done | For 3 hours by now.',
    )
  })

  it('has no bar and no moment where nothing can prove it', () => {
    const standing = { ...proving.standing, needed: Infinity }
    const all = wayOf({ ...proving, standing }, acts)?.all

    expect(all?.[4]).not.toHaveProperty('share')
    expect(linesOf({ ...proving, standing }, acts).at(-1)).toBe(
      'Proven | ahead | It is watched for as long as it stays away.',
    )
  })

  it('says no moment where too few errors came to foresee one', () => {
    const standing = { ...proving.standing, isUnforeseen: true } as const

    expect(linesOf({ ...proving, standing }, acts).at(-1)).toBe(
      'Proven | ahead | Nobody can say when yet.',
    )
  })

  it('ends with the proof, and how fast it was', () => {
    const proven = {
      ...proving,
      first: now - 9 * HOUR,
      standing: { state: 'proven', expected: 31 },
    } as const

    expect(linesOf(proven, [...acts, ...history([1, { does: 'prove' }])]).slice(4)).toEqual([
      'Watched | done | For 3 hours by now, in 300 runs.',
      'Proven | done | 07:40 | Its repair came out 6 hours after the first error.',
    ])
    expect(linesOf({ ...proven, versions: [] }).slice(2)).toEqual([
      'Repaired and out | done | 04:40 | In 1.0.4.',
      'Watched | done | For 4 hours by now.',
      'Proven | done | Nobody has to look at it any more.',
    ])
  })

  it('ends where it came back, and counts the tries', () => {
    const back = { ...proving, standing: { state: 'back', expected: 2, came: 3 } } as const
    const failed = [...acts, ...history([2, { does: 'fail' }])]

    expect(wayOf(back, failed)?.name).toBe('The repair')
    expect(linesOf(back, failed).slice(4)).toEqual([
      'Watched | done | For 1 hour, until an error came.',
      'Came back | failed | 06:40 | You decide whether another agent tries.',
    ])
    const again = [...failed, ...history([1, put])]
    const waiting = {
      standing: { state: 'waiting' },
      task: Task.put('repair', now - HOUR),
    } as const
    expect(wayOf(waiting, again)?.name).toBe('Repair number 2')
    expect(linesOf(waiting, again)[0]).toBe('Asked | done | 07:40 | A person asked for it.')
  })

  it('is measured again where its makers measure it, and has no version that comes out', () => {
    const measured = { over: [], isOpen: true, furthest: null }
    const about = { ...proving, place: 'measured', measured, versions: [] } as const

    const standing = { ...proving.standing, runs: 3, needed: 4 }
    expect(linesOf({ ...about, standing }).slice(2)).toEqual([
      'Repaired | done | 04:40 | Its agent said so.',
      'Being watched | alive | 3 rounds of the 4 that prove 1.0.4 came.',
      'Proven | ahead',
    ])
    expect(wayOf({ ...about, standing })?.all[3]?.share).toBe(0.75)
    expect(wayOf({ ...about, standing: { state: 'repaired' } })?.all[3]?.share).toBe(0)
  })

  it('is not there where nobody is asked to repair it', () => {
    expect(wayOf({ sentence: { words: 'the disk is full', owner: 'user' } })).toBeNull()
    expect(wayOf({ measured: { over: [], isOpen: false, furthest: null } })).toBeNull()
  })
})
