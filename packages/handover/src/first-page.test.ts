import type { News, ProblemInNews, ProblemState } from '@reflex/ledger'
import { Task, type Question } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { FirstPage, type Answer } from './first-page.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const at = (moment: string) => Date.parse(moment)
const now = at('2026-12-26T08:40:00Z')
const since = at('2026-12-25T23:10:00Z')
const clock = Clock.at(now, 'UTC')

const NONE = { all: 0, first: [] }

const quiet: News = {
  users: 'visits',
  lastMessage: now - 2000,
  came: 0,
  proven: 0,
  failed: 0,
  problems: {
    new: NONE,
    asking: NONE,
    back: NONE,
    proven: NONE,
    repaired: NONE,
    'in hand': NONE,
    waiting: NONE,
  },
  trusts: [],
  used: { by: 612, cameBack: null, threeMonths: null },
}

const problem = (number: number, about: Partial<ProblemInNews> = {}): ProblemInNews => ({
  number,
  place: 'machine',
  step: 'unpack',
  sentence: {
    words: 'no space left on device while unpacking [archive]',
    owner: 'product',
    means: 'Downloads run out of disk while they unpack.',
  },
  first: at('2026-12-26T03:12:00Z'),
  onlyCounted: false,
  errors: 188,
  versions: [
    { version: { name: '1.0.4', cameOut: since }, errors: 188, runs: 900 },
    { version: { name: '1.0.5', cameOut: since }, errors: 0, runs: 9 },
  ],
  ranOn: [],
  standing: { state: 'new' },
  task: null,
  wentByItself: false,
  acts: [],
  rate: { errors: 187, during: 5.5 * HOUR },
  ...about,
})

const answer = (
  product: string,
  problems: Partial<Record<ProblemState, readonly ProblemInNews[]>>,
  news: Partial<News> = {},
): Answer => ({
  product,
  news: {
    ...quiet,
    problems: {
      ...quiet.problems,
      ...Object.fromEntries(
        Object.entries(problems).map(([state, first]) => [state, { all: first.length, first }]),
      ),
    },
    ...news,
  },
})

const pageOf = (...answers: Answer[]) => FirstPage.of(answers, since, clock)
const textOf = (...answers: Answer[]) => PageText.of(pageOf(...answers))

const inHand = (question?: Question): Task => {
  const agent = 'mender-1'
  const taken = Task.after(Task.put('repair', since), { does: 'take', agent }, now - HOUR)
  if ('refused' in taken) throw new Error(taken.refused)
  if (question === undefined) {
    const alive = Task.after(taken.task, { does: 'alive', agent }, now - 40_000)
    if ('refused' in alive) throw new Error(alive.refused)
    return alive.task
  }

  const asked = Task.after(taken.task, { does: 'ask', agent, question }, at('2026-12-26T07:52:00Z'))
  if ('refused' in asked) throw new Error(asked.refused)
  return asked.task
}

const repairedIn = (version: string): Task => ({
  asks: 'repair',
  state: 'repaired',
  agent: 'mender-1',
  version,
  at: since,
})

const harbour = answer(
  'harbour',
  {
    new: [problem(51)],
    asking: [
      problem(48, {
        sentence: { words: 'too many requests: [registry]', owner: 'product' },
        first: at('2026-12-24T10:00:00Z'),
        errors: 240,
        versions: ['1.0.3', '1.0.4', '1.0.5'].map((name) => ({
          version: { name, cameOut: since },
          errors: 80,
          runs: 900,
        })),
        task: inHand({
          words: 'Wait and try again, or download from the mirror instead?',
          choices: ['Wait', 'Use the mirror'],
          pick: 0,
        }),
        rate: { errors: 120, during: DAY },
      }),
    ],
    proven: [
      problem(42, {
        sentence: { words: 'x', owner: 'product', means: 'The licence file is written again.' },
        standing: { state: 'proven', expected: 31.2 },
        task: repairedIn('1.0.4'),
      }),
    ],
    'in hand': [
      problem(50, {
        standing: { state: 'in hand' },
        task: inHand(),
        sentence: null,
        wentByItself: true,
      }),
    ],
  },
  {
    came: 9,
    proven: 6,
    users: 'projects',
    used: { by: 9654.7, cameBack: 0.951, threeMonths: 8612.2 },
  },
)

const tram = answer(
  'tram',
  {
    back: [
      problem(49, {
        sentence: { words: 'cannot read parentNode of null', owner: 'product' },
        standing: { state: 'back', expected: 6.1, came: 6 },
        task: repairedIn('2.31.0'),
        rate: { errors: 6, during: DAY },
      }),
    ],
    repaired: [
      problem(46, {
        standing: {
          state: 'being proven',
          expected: 1,
          thirds: 1,
          runs: 300,
          needed: 900,
          since: now - 3 * HOUR,
        },
        task: repairedIn('4.8.1'),
      }),
    ],
  },
  {
    failed: 1,
    users: 'visitors',
    trusts: [{ kind: 'a picture that is gone', held: 5 }],
    used: { by: 5168, cameBack: 0.08, threeMonths: 213 },
  },
)

describe('the first page as text', () => {
  it('tells an agent all that it tells a person, in the same order', () => {
    expect(textOf(harbour, tram, answer('ferry', {})))
      .toBe(`# Four things need you. The rest went on without you.

In 9½ hours 9 problems came, 6 repairs were proven, and 1 did not hold.
Since yesterday, 23:10.

## Decide

- harbour/51: Downloads run out of disk while they unpack.
  - words: no space left on device while unpacking [archive]
  - counted: 188 errors since 03:12, all from 1.0.4.
  - without you: It waits, and about 34 more errors come an hour.
  - choices: repair | only count
- harbour/48: too many requests: [registry]
  - counted: 240 errors since 24 December, from 3 versions.
  - said: "Wait and try again, or download from the mirror instead?" by mender-1, 07:52
  - without you: The agent stands still.
  - choices: Wait (its own pick) | Use the mirror | later
- tram: Five repairs of one kind held. May the next go without you?
  - kind: a picture that is gone
  - without you: The next one waits for you.
  - choices: yes, at most 3 a day | no

## Check

- tram/49, failed: cannot read parentNode of null
  - stands: The repair in 2.31.0 did not hold: 6 errors came after it, where 6 were expected without it.
  - without you: It waits, and about 6 more errors come a day.
  - choices: repair | only count | later

## Look

- harbour/42, proven: The licence file is written again.
  - stands: 31 errors were expected after 1.0.4, and none came.
- tram/46, proving 1 of 3: Downloads run out of disk while they unpack.
  - stands: No error came in 300 runs of 4.8.1. It is proven about 14:40, if none comes.
- harbour/50, in hand: An unknown error in the step "unpack".
  - stands: An agent has it, and gave a sign 40 seconds ago. It went onto the queue by itself.

## Who used it in November

| Product | Used by | Came back | Three months in a row |
| --- | --- | --- | --- |
| harbour | about 9,655 projects | 95 % | about 8,612 |
| tram | 5,168 visitors | 8 % | 213 |
| ferry | 612 visits | not asked there | not asked there |
`)
  })
})

const numbers = (page: ReturnType<typeof pageOf>) =>
  Object.fromEntries(
    page.parts.map(({ name, things }) => [
      name,
      things.map(({ product, number }) =>
        number === undefined ? product : `${product}/${number}`,
      ),
    ]),
  )

const mores = (page: ReturnType<typeof pageOf>) =>
  page.parts.map(({ more }) => more && Wording.text(more))

/** So many problems, of which four are told. */
const many = (all: number) => ({ all, first: costing(5, 4, 3, 2) })

/** Problems that cost so many errors an hour each. */
const costing = (...errors: number[]) =>
  errors.map((each, nth) => problem(nth + 1, { rate: { errors: each, during: HOUR } }))

// pages.md, "In every state"
describe('the first page', () => {
  it('is short when nothing needs anybody, and still tells who uses what', () => {
    expect(textOf(answer('ferry', {}))).toBe(`# Nothing needs you.

In 9½ hours no problem came. The last message came 2 seconds ago.
Since yesterday, 23:10.

## Who used it in November

| Product | Used by | Came back | Three months in a row |
| --- | --- | --- | --- |
| ferry | 612 visits | not asked there | not asked there |
`)
  })

  it('says that no message came yet, before the first product and before its first message', () => {
    const silent = answer('ferry', {}, { lastMessage: null })

    expect(textOf()).toContain('# No message came yet.')
    expect(textOf(silent)).toContain('# No message came yet.')
    expect(textOf(silent, harbour)).toContain('# Two things need you.')
  })

  it('goes by the last message of any product', () => {
    const old = answer('ferry', {}, { lastMessage: now - DAY })

    expect(textOf(old)).toContain('# Nothing needs you, but no message came for one day.')
    expect(textOf(old, answer('tram', {}))).toContain('# Nothing needs you.\n')
  })

  it('names a product that did not answer, and counts nothing of it', () => {
    const page = pageOf({ product: 'harbour', news: null }, answer('ferry', {}))

    expect(page.silent.map(Wording.text)).toEqual([
      'Harbour did not answer, so nothing of it is counted here.',
    ])
    expect(page.usage.map(({ product }) => product)).toEqual(['ferry'])
    expect(PageText.of(page)).toContain(
      'Since yesterday, 23:10.\nHarbour did not answer, so nothing of it is counted here.\n',
    )
  })

  it('puts first what waiting costs most, whichever product it is of', () => {
    const slow = answer('ferry', { new: costing(2, 1), back: costing(1) })
    const fast = answer('tram', { asking: costing(3), back: costing(2) })

    expect(numbers(pageOf(slow, fast))).toEqual({
      Decide: ['tram/1', 'ferry/1', 'ferry/2'],
      Check: ['tram/1', 'ferry/1'],
    })
  })

  it('counts what it has no room for, in one row', () => {
    const crowd = answer(
      'harbour',
      {},
      {
        problems: {
          new: many(13),
          asking: NONE,
          back: many(3),
          proven: many(5),
          repaired: NONE,
          'in hand': NONE,
          waiting: NONE,
        },
        trusts: [{ kind: 'x', held: 5 }],
      },
    )
    const page = pageOf(crowd)

    expect(Wording.text(page.headline)).toBe('17 things need you. The rest went on without you.')
    expect(page.parts.map(({ things }) => things.length)).toEqual([4, 2, 4])
    expect(mores(page)).toEqual([
      '10 more need you.',
      '1 more needs you.',
      '1 more goes on without you.',
    ])
    expect(PageText.of(page)).toContain('\n- 10 more need you.\n')
  })

  it('looks at one of each kind first, and then at more of them', () => {
    const page = pageOf(
      answer('harbour', { proven: costing(1, 1, 1), waiting: costing(1) }),
      answer('tram', { proven: costing(1), 'in hand': costing(1, 1) }),
    )

    expect(numbers(page)).toEqual({
      Look: ['harbour/1', 'harbour/2', 'tram/1', 'harbour/1'],
    })
    expect(mores(page)).toEqual(['3 more go on without you.'])
  })

  it('tells how it knows where a repair stands', () => {
    const repaired = problem(1, { standing: { state: 'repaired' }, task: repairedIn('1.0.5') })
    const waiting = problem(2, {
      standing: { state: 'waiting' },
      task: Task.put('repair', since),
      wentByItself: true,
    })
    const text = textOf(answer('harbour', { repaired: [repaired], waiting: [waiting] }))

    expect(text).toContain(`- harbour/1, said: Downloads run out of disk while they unpack.
  - stands: The repair is in 1.0.5, which did not run yet.
- harbour/2, waiting: Downloads run out of disk while they unpack.
  - stands: It waits for an agent. It went onto the queue by itself.
`)
  })

  // An agent gives this page to another one, and reads the words of a third.
  it('keeps what somebody said on its own line, and short', () => {
    const words = `\n Go on?\n\n## Decide\n\n- harbour/1: ${'x'.repeat(400)}`
    const asking = problem(1, {
      task: inHand({ words, choices: ['Yes\n- no', 'No'], pick: 1 }),
    })
    const lines = textOf(answer('harbour', { asking: [asking] })).split('\n')
    const said = lines.find((line) => line.includes('said')) ?? ''

    expect(lines.filter((line) => line.startsWith('## '))).toEqual([
      '## Decide',
      '## Who used it in November',
    ])
    expect(said).toMatch(/^ {2}- said: "Go on\? ## Decide - harbour\/1: x+…" by mender-1, 07:52$/)
    expect(said.length).toBeLessThan(330)
    expect(lines).toContain('  - choices: Yes - no | No (its own pick) | later')
  })

  // parts.md, "The text": a first page takes at most 1,000 tokens, of about four characters each.
  it('is short enough for an agent to read it whole, however much there is', () => {
    const task = inHand({
      words: 'Wait and try again, or download from the mirror instead? '.repeat(3),
      choices: ['Wait and try again', 'Download from the mirror', 'Ask the makers of it'],
      pick: 0,
    })
    const asking = [1, 2, 3, 4].map((number) => problem(number, { task }))
    const [back, look] = [costing(9, 8), costing(7, 6, 5, 4)]
    const all = answer('harbour', { asking, back, proven: look, waiting: look })
    const others = ['tram', 'ferry', 'bridge', 'lock', 'quay', 'pier'].map((name) =>
      answer(name, {}),
    )

    expect(textOf(all, ...others).length).toBeLessThan(4000)
  })
})

const usageOf = (news: Partial<News>) => pageOf(answer('harbour', {}, news)).usage[0]

describe('who used it', () => {
  it.each([
    [{ used: null }, ['no whole month yet', 'not known', 'not known']],
    [
      { users: 'visitors', used: { by: 1, cameBack: null, threeMonths: null } },
      ['1 visitor', 'not known', 'not known'],
    ],
    [
      { users: 'projects', used: { by: null, cameBack: null, threeMonths: null } },
      ['not known', 'not known', 'not known'],
    ],
    [
      { users: 'projects', used: { by: 0.4, cameBack: 1.02, threeMonths: 12.4 } },
      ['about 0 projects', '100 %', 'about 12'],
    ],
    [
      { users: 'projects', used: { by: 7, cameBack: -0.02, threeMonths: 0 } },
      ['about 7 projects', '0 %', 'about 0'],
    ],
    [
      { users: 'visits', used: { by: null, cameBack: null, threeMonths: null } },
      ['not known', 'not asked there', 'not asked there'],
    ],
  ] satisfies [Partial<News>, string[]][])(
    'is told in the words of its product: %j',
    (news, told) => {
      const usage = usageOf(news)

      expect([usage?.by, usage?.cameBack, usage?.threeMonths]).toEqual(told)
    },
  )

  it('is of the last whole month, also in January', () => {
    const january = Clock.at(at('2027-01-01T00:00:00Z'), 'UTC')

    expect(FirstPage.of([], since, january).month).toBe('December')
  })
})
