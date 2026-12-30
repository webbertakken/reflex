import type { FactOfMeasurement, MeasuredDecision } from '@reflex/ledger'
import type { Act } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { FirstPage } from './first-page.ts'
import { MeasuredPage } from './measured-page.ts'
import { MeasurementPage } from './measurement-page.ts'
import { TaskTold } from './new-task.ts'
import { clock, now } from './night.ts'
import { PageText } from './page-text.ts'
import { QueuePage } from './queue-page.ts'
import { commitOf, measuring, nights, type Nightly } from './rounds-story.ts'
import { Wording } from './wording.ts'

const PATH = 'moving-a-stop-city-map-whole'
const at: FactOfMeasurement = { measurement: PATH, name: 'measured' }
const agent = 'mender-1'
const HOUR = 3_600_000

const SWINGING = Array.from({ length: 20 }, (_, nth) => (nth % 5 === 1 ? 60 : 40))
const close: Nightly = { values: SWINGING }
const slower: Nightly = { values: [...nights(9, 20), ...nights(9, 40)] }

const open = (its: Nightly) => {
  const kept = measuring([its])
  const one = (then = now) => {
    const found = kept.measured.one(PATH, then)
    if (found === null) throw new Error('it is not there')
    return MeasurementPage.of('tram', found, Clock.at(then, 'UTC'))
  }
  const does = (act: Act) => kept.actOnWhy(at, act, now)
  return {
    kept,
    does,
    decide: (decision: MeasuredDecision, then = now - 3 * HOUR) =>
      kept.decideMeasured(PATH, decision, then),
    /** An agent takes what was asked and says this of it. */
    agentSays: (act: Act) => {
      does({ does: 'take', agent })
      does(act)
    },
    page: one,
    ask: () => {
      const { ask } = one()
      return (
        ask && [
          ask.state,
          Wording.text(ask.stands ?? []),
          ask.said?.words ?? null,
          ask.choices.map(({ name }) => name),
        ]
      )
    },
  }
}

const says = (its: Nightly, decision: MeasuredDecision): string => {
  const { decide, kept } = open(its)
  decide(decision)
  const [task] = kept.untold()
  return task === undefined ? '' : TaskTold.of('tram', task, clock).says
}

// docs/specs/015-measurements/measurements.md, "A task at a measurement"
describe('what is asked of an agent at a measurement', () => {
  it.each<[string, Nightly, MeasuredDecision]>([
    ['Moving a stop, City map, whole: give it a budget of 60 ms.', close, 'budget'],
    ['Moving a stop, City map, whole: make it faster.', close, 'repair'],
    [
      'Moving a stop, City map, whole: bring it further within its budget of 50 KB.',
      { ...close, unit: 'KB' },
      'repair',
    ],
    [
      'Moving a stop, City map, whole: bring it further within its budget of at least 50 s.',
      { ...close, budget: { atLeast: 50 }, unit: 's', values: SWINGING.map((one) => 100 - one) },
      'repair',
    ],
    ['Why does Moving a stop, City map, whole take longer?', slower, 'why'],
    [
      'Why does Moving a stop, City map, whole take less long?',
      { values: slower.values.toReversed() },
      'why',
    ],
    ['Why did Moving a stop, City map, whole go up?', { ...slower, unit: 'KB' }, 'why'],
    [
      'Why did Moving a stop, City map, whole go down?',
      { unit: null, values: slower.values.toReversed() },
      'why',
    ],
  ])('is %j', (said, its, decision) => {
    const wide = { atMost: 1000 }
    expect(says(decision === 'why' ? { budget: wide, ...its } : its, decision)).toBe(said)
  })

  it('is a repair to whoever listens, at the address of the measurement', () => {
    const { decide, kept } = open(close)
    decide('budget')

    expect(kept.untold().map((task) => TaskTold.of('tram', task, clock))).toEqual([
      {
        task: `tram/measured/${PATH}`,
        asks: 'repair',
        says: 'Moving a stop, City map, whole: give it a budget of 60 ms.',
      },
    ])
  })

  it('stands on the queue with what was measured then', () => {
    const both = [close, slower].map((its) => {
      const { decide, kept } = open(its)
      decide(its === close ? 'budget' : 'why')
      return QueuePage.of([{ project: 'tram', queue: kept.queue(now) }], clock).free.tasks.map(
        ({ fact, about }) => [fact, Wording.text(about ?? [])],
      )
    })

    expect(both).toEqual([
      [[`measured/${PATH}`, 'It was over its budget of 50 ms in 4 of the last 20 rounds.']],
      [[`measured/${PATH}`, '40 ms, was 20 ms, of 50 ms, since 18 December.']],
    ])
  })
})

describe('a budget that is too close to tell', () => {
  it('can wait on the first page, with its line and three choices', () => {
    const { kept } = open(close)
    const page = FirstPage.of([{ project: 'tram', news: kept.news(0, now, 4) }], now - 1, clock)

    expect(Wording.text(page.headline)).toBe('All is well. Nothing needs you now.')
    expect(PageText.of(page)).toContain(`## Can wait

Nobody works on it.

- tram/measured/${PATH}: Moving a stop, City map, whole is too close to its budget to tell.
  - counted: It was over its budget of 50 ms in 4 of the last 20 rounds. 60 ms would hold 19 of 20 rounds.
  - its last rounds: over its budget in 4 of 20 rounds
  - without you: Nobody can tell whether it got worse.
  - choices: make it faster | wider budget | later
`)
  })

  it('is found among what goes on once an agent has it', () => {
    const { kept, decide } = open(close)
    decide('budget')
    const page = FirstPage.of([{ project: 'tram', news: kept.news(0, now, 4) }], now - 1, clock)

    expect(Wording.text(page.headline)).toBe('No message came yet.')
    expect(page.parts.map(({ name, things }) => [name, things[0]?.mark])).toEqual([
      ['Look', 'waiting'],
    ])
  })

  it('can wait on the page of what is measured as well', () => {
    const { kept } = open(close)
    const page = MeasuredPage.of('tram', kept.measured.all(now), clock)

    expect(page.rows.map(({ what }) => what)).toEqual(['can wait'])
    expect(PageText.ofMeasured(page))
      .toContain(`  - known: Slow now and then: over its budget in 4 of the last 20 rounds.
  - at: ${PATH}
  - choices: make it faster | wider budget | later
`)
  })

  it('asks whether what is no time can be improved', () => {
    const { ask } = open({ ...close, unit: 'KB' })

    expect(ask()?.[3]).toEqual(['improve it', 'wider budget', 'later'])
  })

  it('is asked of nobody any more after 90 days without a round', () => {
    const { page } = open(close)

    expect(page(now + 91 * 24 * HOUR).ask).toBeNull()
  })

  it('says when it asks again after Later, and until then can be asked by hand', () => {
    const { decide, ask } = open(close)
    decide('later')

    expect(ask()).toEqual([
      'set aside',
      'Somebody chose Later. Reflex asks again once it was over in more than 4 of the last 20 rounds.',
      null,
      ['undo'],
    ])
  })

  it('says what was asked, who has it, and what that asks', () => {
    const { decide, does, ask } = open(close)
    decide('budget')
    expect(ask()).toEqual([
      'waiting',
      'Asked to give it a budget of 60 ms, 3 hours ago. It waits for an agent.',
      null,
      ['undo'],
    ])

    does({ does: 'take', agent })
    expect(ask()).toEqual([
      'in hand',
      'Asked to give it a budget of 60 ms, 3 hours ago. An agent has worked on it for 1 minute.',
      null,
      [],
    ])

    const question = { words: 'For both maps?', choices: ['Both', 'This one'], pick: 1 }
    does({ does: 'ask', agent, question })
    expect(ask()).toEqual([
      'needs a person',
      'Asked to give it a budget of 60 ms, 3 hours ago. An agent has it, and waits for an answer.',
      'For both maps?',
      ['Both', 'This one (its own pick)'],
    ])
  })

  it('says why an agent gave it back', () => {
    const { decide, agentSays, ask } = open(close)
    decide('repair')
    agentSays({ does: 'give back', agent, why: 'It draws no more than it has to.' })

    expect(ask()).toEqual([
      'waiting',
      'Asked to make it faster, 3 hours ago. An agent gave it back, so it waits for the next one.',
      'It draws no more than it has to.',
      ['undo'],
    ])
  })

  it.each([
    [commitOf(0), ''],
    ['fedcba9', ' No round has it yet.'],
  ])('says which commit is said to do it: %s', (version, more) => {
    const { decide, agentSays, ask, page, kept } = open(close)
    decide('budget')
    agentSays({ does: 'done', agent, version })

    expect(ask()).toEqual([
      'said',
      `An agent was to give it a budget of 60 ms, and said that ${version} does it.${more}`,
      null,
      [],
    ])
    expect(page(now + 15 * 24 * HOUR).done).toHaveLength(3)
    const news = kept.news(now - 1, now, 4)
    const first = PageText.of(FirstPage.of([{ project: 'tram', news }], now - 1, clock))
    expect(first).toContain(`  - stands: An agent said that ${version} does it.\n`)
  })

  it('no longer says so after 14 days', () => {
    const { decide, kept } = open(close)
    decide('budget', now - 20 * 24 * HOUR)
    kept.actOnWhy(at, { does: 'take', agent }, now - 20 * 24 * HOUR)
    const done = { does: 'done', agent, version: commitOf(0) } as const
    kept.actOnWhy(at, done, now - 15 * 24 * HOUR)
    const one = kept.measured.one(PATH, now)

    expect(one && MeasurementPage.of('tram', one, clock).ask).toBeNull()
  })
})

// docs/specs/015-measurements/measurements.md, "When it moved"
describe('a move', () => {
  it.each<[string, Partial<Nightly>]>([
    ['takes longer', {}],
    ['takes less long', { values: slower.values.toReversed() }],
    ['went up', { unit: 'KB' }],
    ['went down', { unit: 'KB', values: slower.values.toReversed() }],
  ])('is asked after by what it did: it %s', (did, more) => {
    const { decide, ask } = open({ ...slower, ...more })
    decide('why')

    expect(ask()?.[1]).toMatch(`Asked why it ${did}, `)
  })

  it('can be asked after, and has its answer until it is asked again', () => {
    const { decide, agentSays, ask, page } = open(slower)
    expect(ask()).toEqual(['can be asked', '', null, ['why']])

    decide('why')
    expect(ask()?.[1]).toBe('Asked why it takes longer, 3 hours ago. It waits for an agent.')

    agentSays({ does: 'answer', agent, words: 'The tiles are larger.' })
    expect(ask()).toEqual([
      'said',
      'Asked why it takes longer, 3 hours ago.',
      'The tiles are larger.',
      ['why'],
    ])
    expect(PageText.ofMeasurement(page())).toContain(`## What to do

- stands: Asked why it takes longer, 3 hours ago.
- said: "The tiles are larger." by mender-1, 08:40
- choices: why
`)
    expect(page(now + 14 * 24 * HOUR).ask).toBeNull()
  })

  it('is asked of nobody while its budget says more', () => {
    const { ask } = open({ values: [...nights(9, 20), ...nights(9, 80)] })

    expect(ask()).toBeNull()
  })
})
