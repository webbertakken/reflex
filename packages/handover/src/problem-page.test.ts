import type { Did, ProblemWhole } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { clock, hoursOf, inHand, now, problem, rateOf, repairedIn, whys } from './night.ts'
import { PageText } from './page-text.ts'
import { ProblemPage } from './problem-page.ts'
import { Wording } from './wording.ts'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const HOUR = 60 * MINUTE
const agent = 'mender-1'
const question = { words: 'Wait,\n or go on?', choices: ['Wait', 'Go  on'], pick: 0 }

const pageOf = (about: Partial<ProblemWhole['problem']> = {}, more: Partial<ProblemWhole> = {}) =>
  ProblemPage.of(
    'harbour',
    {
      problem: problem(51, about),
      history: [],
      whys: [],
      users: 'visits',
      written: [],
      wrote: [],
      notes: [],
      ...more,
    },
    clock,
  )
/** What these acts left behind, one a minute. */
const story = (...dids: Did[]) =>
  pageOf(
    {},
    { history: dids.map((did, nth) => ({ at: now - (dids.length - nth) * MINUTE, did })) },
  ).done.map(({ at, says, said }) => [
    at,
    Wording.text(says),
    ...(said === undefined ? [] : [said]),
  ])

const thingOf = (about: Partial<ProblemWhole['problem']>) => {
  const { mark, stands, withoutYou, choices = [], counted, words } = pageOf(about).thing
  // Whatever its state, what was counted is told.
  expect(Wording.text(counted ?? [])).toContain('188 errors since 03:12')
  expect(words).toContain('no space left')
  return {
    mark,
    stands: Wording.text(stands ?? []),
    withoutYou: Wording.text(withoutYou ?? []),
    choices: choices.map(({ says }) => says),
  }
}

const version = (nth: number) => ({
  version: { name: `1.0.${nth}`, cameOut: now },
  errors: 1,
  runs: 9,
})

const wordOf = (about: Partial<ProblemWhole['problem']>) => {
  const { word, presses } = pageOf(about)
  return [word, presses]
}

const came = (hours: number, errors: number, runs: number) => ({
  version: { name: `1.0.${10 - hours}`, cameOut: now - hours * HOUR },
  errors,
  runs,
})

const some = (count: number) =>
  pageOf({ versions: Array.from({ length: count }, (_, nth) => version(nth)) })

const onPages = (count: number) =>
  pageOf({ pages: Array.from({ length: count }, (_, nth) => ({ page: `/${nth}`, errors: 1 })) })

// docs/specs/004-interface-design/pages.md, "The page of a problem"
describe('the page of a problem', () => {
  it('tells an agent all that it needs to begin', () => {
    const page = pageOf(
      {
        hours: hoursOf({ 18: 100, 22: 2, 23: 1 }, { 22: 2, 20: 1.2, 21: 3.6, 23: 2 }),
        ranOn: [
          { platform: 'ubuntu', version: '24.04', errors: 1180 },
          { platform: 'docker', version: null, errors: 8 },
        ],
        spots: [
          { file: 'src/board.ts', line: 42, version: '1.0.4', errors: 1180 },
          { file: 'src/seat.ts', line: 7, version: '1.0.5', errors: 1 },
        ],
        pages: [
          { page: '/orders/[order]', errors: 1180 },
          { page: '/', errors: 1 },
        ],
      },
      {
        history: [{ at: now - MINUTE, did: { does: 'put', byItself: false } }],
        whys: [whys.waiting],
      },
    )

    expect(PageText.ofProblem(page)).toBe(`# Downloads run out of disk while they unpack.

- problem: harbour/51, needs a person
- where: On a machine, in the step unpack.
- stands: It waits for you.
- words: no space left on device while unpacking [archive]
- counted: 188 errors since 03:12, 103 of them in the last 24 hours.
- lately: In the last 24 hours 103 errors came, and about 9 that were expected did not.
- without you: It stays broken, and about 34 more errors come an hour.
- choices: repair | only count | later
- trend: It began 5½ hours ago, the last one within the last hour
- often: About 1 in 5 runs: 188 of 900, in versions with this error

## Where in the code

- src/board.ts:42 in 1.0.4: 1,180
- src/seat.ts:7 in 1.0.5: 1

## On which pages

- /orders/[order]: 1,180
- /: 1

## By the hour

- 03:00: 100 errors
- 05:00: about 1 was expected and did not come
- 06:00: about 4 were expected and did not come
- 07:00: 2 errors, and about 2 were expected and did not come
- 08:00: 1 error, and about 2 were expected and did not come

## What was done

- 08:39: A person asked for it.
- 03:12: The first error came.

## What was asked

- harbour/51/errors, waiting: Why 66 errors?
  - about: Downloads run out of disk while they unpack.
  - stands: It waits for an agent.
  - choices: undo

## In which versions

| Version | Came out | Runs | Errors |
| --- | --- | --- | --- |
| 1.0.5 | yesterday, 23:10 | 9 | 0 |
| 1.0.4 | yesterday, 23:10 | 900 | 188 |

## Where it ran

- ubuntu 24.04: 1,180
- docker: 8
`)
  })

  it('says where it ran in a sentence, where all of its errors came there', () => {
    const on = (...ranOn: ProblemWhole['problem']['ranOn']) => pageOf({ errors: 188, ranOn })
    const bun = { platform: 'bun', version: '1.5.0', errors: 188 }
    const linux = { platform: 'linux', version: null, errors: 188 }

    expect(PageText.ofProblem(on(bun, linux))).toContain('All of them came on bun 1.5.0 and linux.')
    expect(
      PageText.ofProblem(
        pageOf({ errors: 188, ranOn: [bun, linux, { ...linux, platform: 'docker' }] }),
      ),
    ).toContain('All of them came on bun 1.5.0, linux, and docker.')
    expect(PageText.ofProblem(pageOf({ errors: 1, ranOn: [{ ...bun, errors: 1 }] }))).toContain(
      'It came on bun 1.5.0.',
    )
    expect(on(bun, { ...linux, errors: 3 }).onAll).toBeNull()
  })

  it('says of a version whether anybody told its runs, and whether the repair came out with it', () => {
    const versions = [
      { version: { name: '4f9e21c', cameOut: now - 9 }, errors: 462, runs: 0 },
      { version: { name: '58d390b', cameOut: now - 8 }, errors: 0, runs: 0 },
    ]
    const standing = { state: 'proven', expected: 6 } as const
    const page = pageOf({ versions, standing, task: repairedIn('58d390b') })

    expect(page.versions).toMatchObject([
      { runs: '0', hasRepair: true },
      { runs: 'not told', hasRepair: false },
    ])
    expect(PageText.ofProblem(page)).toContain('| 58d390b, the repair |')
  })

  it('says what somebody could not do, and what was wrong, each once', () => {
    const said = { found: 'No folder\nwas made. ', noticed: 'saw an empty room' }
    const task = { ...repairedIn('1.0.5'), ...said }
    const done = { does: 'done', agent, version: '1.0.5', ...said } as const
    const before = { ...done, version: '1.0.3', found: 'It was full.' }
    const page = pageOf(
      { harm: 'could not start', standing: { state: 'repaired' }, task },
      { history: [before, done].map((did) => ({ at: now, did })) },
    )
    const text = PageText.ofProblem(page)

    expect(text).toContain(
      '- harm: In about 1 in 5 runs somebody saw an empty room, says mender-1.\n',
    )
    expect(text).toContain('What was wrong: "No folder was made."')
    expect(page.done.map((one) => one.said)).toEqual([undefined, 'It was full.', undefined])
  })

  it('tells what was done only where the way of the repair does not', () => {
    const put = { at: now - 9, did: { does: 'put', byItself: false } } as const
    const undo = { at: now - 8, did: { does: 'take back' } } as const
    const task = Task.put('repair', now)
    const waiting = { standing: { state: 'waiting' }, task } as const

    expect(pageOf().hasMoreDone).toBe(false)
    expect(pageOf(waiting, { history: [put] }).hasMoreDone).toBe(false)
    expect(pageOf(waiting, { history: [put, undo, put] }).hasMoreDone).toBe(true)
    expect(pageOf({}, { history: [put, undo] }).hasMoreDone).toBe(true)
  })

  it('leaves out what has nothing in it', () => {
    const text = PageText.ofProblem(pageOf())

    expect(text).not.toContain('## By the hour')
    expect(text).not.toContain('## What was asked')
    expect(text).not.toContain('## Where it ran')
    expect(text).not.toContain('## Where in the code')
    expect(text).not.toContain('## On which pages')
  })

  it('tells of the ten pages with the most errors, and how many more had any', () => {
    expect(onPages(10)).toMatchObject({ morePages: null, pages: { length: 10 } })
    expect(onPages(11)).toMatchObject({ pages: { length: 10 } })
    expect(PageText.ofProblem(onPages(11))).toContain('- /9: 1\n\n1 more page had errors.\n')
    expect(PageText.ofProblem(onPages(12))).toContain('\n\n2 more pages had errors.\n')
  })

  it('tells of the twelve versions that came out last, and what came in those before them', () => {
    expect(some(12)).toMatchObject({ moreVersions: null, versions: { length: 12 } })
    const { versions, moreVersions } = some(13)
    expect([versions[0]?.name, versions.length]).toEqual(['1.0.12', 12])
    expect(Wording.text(moreVersions ?? [])).toBe('1 version came out before those, with 1 error.')
    expect(PageText.ofProblem(some(14))).toContain(
      '\n\n2 versions came out before those. 2 errors came in 2 of them.\n',
    )
  })

  it('says how many of all versions had it, and where older ones had most of the errors', () => {
    const those = [
      ...Array.from({ length: 11 }, () => 0),
      2,
      ...Array.from({ length: 11 }, () => 0),
    ]
    const versions = [0, 16, ...those].map((errors, nth) => ({ ...version(nth), errors }))
    const page = pageOf({ versions })

    expect(page.inVersions).toEqual({ having: 2, all: 25 })
    expect(Wording.text(page.moreVersions ?? [])).toBe(
      '13 versions came out before those. 16 errors came in 1 of them.',
    )
    const quiet = pageOf({ versions: versions.slice(2) })
    expect(Wording.text(quiet.moreVersions ?? [])).toBe(
      '11 versions came out before those, with no error.',
    )
  })

  it.each([
    ['machine', 'On a machine'],
    ['browser', 'In a browser'],
    ['server', 'On a server'],
  ] as const)('says where it goes wrong: %s', (place, where) => {
    expect(Wording.text(pageOf({ place }).where)).toBe(`${where}, in the step unpack.`)
    const called = 'the hall'
    const its = place === 'browser' ? 'on the hall' : 'in the hall'
    expect(Wording.text(pageOf({ place, called }).where)).toBe(`${where}, ${its}, the step unpack.`)
  })
})

describe('where a problem stands on its page', () => {
  const waits = 'It stays broken, and about 34 more errors come an hour.'

  it('is that it waits for a person', () => {
    expect(thingOf({})).toEqual({
      mark: 'needs a person',
      stands: 'It waits for you.',
      withoutYou: waits,
      choices: ['Let an agent repair it', 'Only count it', 'Later'],
    })
  })

  // docs/specs/004-interface-design/parts.md, "A thing to decide"
  it('is that it can wait, where the first page says so', () => {
    expect(wordOf({ rate: rateOf(188, 6 * HOUR) })).toEqual(['Repair it?', true])
    expect(wordOf({ rate: rateOf(1, 9 * HOUR) })).toEqual(['Can wait', false])
    expect(wordOf({ standing: { state: 'waiting' } })).toEqual(['Waiting', false])
  })

  it('is that a single error can be closed, for it asks again once it comes again', () => {
    const { thing } = pageOf({ errors: 1, rate: rateOf(0, HOUR) })

    expect(thing.choices?.map(({ name }) => name)).toEqual([
      'close',
      'repair',
      'only count',
      'later',
    ])
    expect(Wording.text(thing.withoutYou ?? [])).toBe('It stays open, though it came only once.')
  })

  it('has the hours in the place of runs, where its errors come in none', () => {
    const about = {
      isOutsideRuns: true,
      errors: 14,
      versions: [came(9, 14, 90), came(6, 0, 900)],
    } as const
    const stopped = pageOf({ ...about, rate: rateOf(14, 9 * HOUR) })
    const standing = {
      state: 'being proven',
      expected: 2,
      thirds: 1,
      runs: 90,
      needed: 900,
      since: now - 6 * HOUR,
    } as const
    const proving = pageOf({ ...about, standing, task: repairedIn('1.0.4') })

    expect(stopped.inRuns).toBeNull()
    expect(Wording.text(stopped.thing.withoutYou ?? [])).toBe(
      'It stays open, though none came in 6 hours of newer versions.',
    )
    expect(Wording.text(proving.thing.stands ?? [])).toMatch(
      /^The repair holds so far: no error came in 6 hours\. It is proven/,
    )
  })

  // docs/specs/007-problems/problems.md, "What stopped"
  it('is that it may be closed, where its errors stopped', () => {
    const silent = { errors: 187, during: 600 * MINUTE, silentFor: 90 * MINUTE, goesOn: false }
    const choices = ['Close it', 'Let an agent repair it', 'Only count it', 'Later']

    expect(pageOf({ rate: silent }).state).toBe('stopped')
    expect(pageOf({ rate: silent }).stages).toBeNull()
    expect(thingOf({ rate: silent })).toEqual({
      mark: 'needs a person',
      stands: 'It waits for you.',
      withoutYou: 'It stays open, though none came for 1½ hours.',
      choices,
    })
    const versions = [
      { version: { name: '1.0.4', cameOut: now - 9 }, errors: 188, runs: 900 },
      { version: { name: '1.0.5', cameOut: now - 8 }, errors: 0, runs: 400 },
    ]
    expect(thingOf({ versions })).toMatchObject({
      withoutYou: 'It stays open, though none came in 400 runs of newer versions.',
      choices,
    })
    const back = { standing: { state: 'back', expected: 6, came: 9 }, rate: silent } as const
    const task = repairedIn('1.0.5')
    expect(pageOf({ ...back, task }).state).toBe('stopped')
    expect(thingOf({ ...back, task })).toMatchObject({ mark: 'failed', choices })
  })

  it('is that somebody closed it, which can be undone', () => {
    const { state, stages } = pageOf({ standing: { state: 'closed' } })
    expect([state, stages]).toEqual(['closed', null])
    expect(thingOf({ standing: { state: 'closed' } })).toEqual({
      mark: 'closed',
      stands: 'Somebody closed it. If an error comes again, Reflex asks you again.',
      withoutYou: '',
      choices: ['Open it again', 'Let an agent repair it'],
    })
  })

  it('is that Reflex closed it, by what it counted, with how it stopped', () => {
    const closing = {
      at: now,
      version: '1.0.5',
      byItself: { runs: 400, during: 9 * HOUR },
      ended: null,
      isOpened: false,
    }
    const about = {
      standing: { state: 'closed' },
      closing,
      versions: [
        { version: { name: '1.0.4', cameOut: now - 10 * HOUR }, errors: 188, runs: 900 },
        { version: { name: '1.0.5', cameOut: now - 9 * HOUR }, errors: 0, runs: 500 },
      ],
    } as const
    const { state, stopped } = pageOf(about)

    expect([state, stopped?.name]).toEqual(['closed', 'How it stopped'])
    expect(thingOf(about)).toMatchObject({
      mark: 'closed',
      stands:
        'Reflex closed it, for none came in 400 runs of newer versions. If an error comes again, it is open again.',
      choices: ['Open it again', 'Let an agent repair it'],
    })
  })

  it('is that it is only counted, which can be undone', () => {
    expect(thingOf({ onlyCounted: true, standing: { state: 'only counted' } })).toEqual({
      mark: 'only counted',
      stands: 'Somebody chose to only count it.',
      withoutYou: 'It is only counted, and about 34 more errors come an hour.',
      choices: ['Let an agent repair it', 'Let it ask me again'],
    })
  })

  it('is nothing that anybody here can do about an error of its user', () => {
    const { words } = problem(51).sentence ?? { words: '' }
    const means = 'The disk is full.'

    expect(thingOf({ sentence: { words, means, owner: 'user' } })).toEqual({
      mark: 'only counted',
      stands: 'Its makers say that they cannot mend this, so nobody is asked to repair it.',
      withoutYou: '',
      choices: [],
    })
  })

  it('is with an agent, or waits for one', () => {
    const waiting = Task.put('repair', now)

    expect(thingOf({ standing: { state: 'waiting' }, task: waiting })).toMatchObject({
      mark: 'waiting',
      stands: 'It waits for an agent.',
      choices: ['Take it back'],
    })
    expect(thingOf({ standing: { state: 'in hand' }, task: inHand() })).toMatchObject({
      mark: 'in hand',
      stands: 'An agent has worked on it for 1 hour.',
      choices: [],
    })
  })

  it('is that its agent asks something', () => {
    expect(thingOf({ standing: { state: 'in hand' }, task: inHand(question) })).toMatchObject({
      mark: 'needs a person',
      stands: 'An agent has it, and waits for an answer.',
      withoutYou: 'The agent stands still.',
      choices: ['Wait', 'Go on', 'Later'],
    })
  })

  it('is how its repair holds', () => {
    const task = repairedIn('1.0.5')

    expect(thingOf({ standing: { state: 'back', expected: 6, came: 9 }, task })).toMatchObject({
      mark: 'failed',
      choices: ['Let an agent repair it', 'Only count it', 'Later'],
    })
    expect(thingOf({ standing: { state: 'proven', expected: 6 }, task })).toEqual({
      mark: 'proven',
      stands: '6 errors were expected after 1.0.5, and none came.',
      withoutYou: '',
      choices: [],
    })
  })

  it('is that an agent gave it back, with why', () => {
    const givenBack = { agent, why: 'I may not read the logs.' }
    const task: Task = { asks: 'repair', state: 'waiting', since: now, givenBack }
    const { thing } = pageOf({ standing: { state: 'waiting' }, task })

    expect(Wording.text(thing.stands ?? [])).toBe(
      'An agent gave it back, so it waits for the next one.',
    )
    expect(thing.said).toEqual({ words: 'I may not read the logs.', by: agent, at: '08:40' })
  })
})

// docs/specs/004-interface-design/parts.md, "What was done"
describe('what was done about a problem', () => {
  it('is told in one sentence each, the last one first', () => {
    const first = ['03:12', 'The first error came.']

    expect(story()).toEqual([first])
    expect(
      story(
        { does: 'put', byItself: true },
        { does: 'take', agent },
        { does: 'ask', agent, question },
        { does: 'choose', choice: 1 },
        { does: 'choose', choice: null },
        { does: 'give back', agent, why: ' I cannot.\n' },
        { does: 'take', agent: 'mender-2' },
        { does: 'done', agent: 'mender-2', version: '1.0.5' },
        { does: 'prove' },
        { does: 'fail' },
        { does: 'put', byItself: false },
        { does: 'take back' },
        { does: 'only count' },
        { does: 'close', byItself: null },
        { does: 'come back' },
        { does: 'close', byItself: { runs: 16_484, during: DAY } },
        { does: 'open again' },
        { does: 'close', byItself: { runs: 0, during: 9 * HOUR } },
      ),
    ).toEqual([
      ['08:39', 'Reflex closed it, for 9 hours of newer versions went by without an error.'],
      ['08:38', 'Somebody opened it again.'],
      ['08:37', 'Reflex closed it, for 16,484 runs of newer versions went by without an error.'],
      ['08:36', 'An error came in spite of that, so it is open again.'],
      ['08:35', 'Somebody closed it.'],
      ['08:34', 'Somebody chose to only count it.'],
      ['08:33', 'Somebody took it off the queue.'],
      ['08:32', 'A person asked for it.'],
      ['08:31', 'An error came from a version that has the repair.'],
      ['08:30', 'The repair was found proven.'],
      ['08:29', 'mender-2 said that it is repaired in 1.0.5.'],
      ['08:28', 'mender-2 took it.'],
      ['08:27', 'mender-1 gave it back.', 'I cannot.'],
      ['08:26', 'Somebody took the choice back.'],
      ['08:25', 'Somebody chose "Go on".'],
      ['08:24', 'mender-1 asked what to do.', 'Wait,\n or go on?'],
      ['08:23', 'mender-1 took it.'],
      ['08:22', 'It went onto the queue by itself.'],
      first,
    ])
  })

  it('names a choice by what was asked last before it', () => {
    const later = { words: 'Which one?', choices: ['Red', 'Blue'], pick: 0 }

    expect(
      story(
        { does: 'ask', agent, question },
        { does: 'choose', choice: 0 },
        { does: 'ask', agent, question: later },
        { does: 'choose', choice: 0 },
      ).map(([, says]) => says),
    ).toEqual([
      'Somebody chose "Red".',
      'mender-1 asked what to do.',
      'Somebody chose "Wait".',
      'mender-1 asked what to do.',
      'The first error came.',
    ])
  })

  it('has what an agent said on one line of the text', () => {
    const history = [{ at: now, did: { does: 'ask', agent, question } as const }]

    expect(PageText.ofProblem(pageOf({}, { history })))
      .toContain(`- 08:40: mender-1 asked what to do.
  - said: "Wait, or go on?"
- 03:12: The first error came.
`)
  })
})

describe('the log lines of a problem', () => {
  it('are told by how many there are, and lead to them', () => {
    const page = pageOf({}, { written: [{ number: 12, all: 1337, last: now - 5 * MINUTE }] })

    expect(page.written).toEqual([
      { says: '1,337 lines, the last 5 minutes ago', to: '/harbour/errors/12' },
    ])
    expect(PageText.ofProblem(page)).toContain(
      '## What was written\n\n- 1,337 lines, the last 5 minutes ago: read them at /harbour/errors/12',
    )
    expect(PageText.ofProblem(pageOf())).not.toContain('What was written')
  })
})
