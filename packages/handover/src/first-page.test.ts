import type { News } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { FirstPage, type Answer } from './first-page.ts'
import {
  answer,
  clock,
  ferry,
  harbour,
  inHand,
  NONE,
  now,
  problem,
  repairedIn,
  since,
  tram,
} from './night.ts'
import { PageText } from './page-text.ts'
import { Wording } from './wording.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const pageOf = (...answers: Answer[]) => FirstPage.of(answers, since, clock)
const textOf = (...answers: Answer[]) => PageText.of(pageOf(...answers))

describe('the first page as text', () => {
  it('tells an agent all that it tells a person, in the same order', () => {
    expect(textOf(harbour, tram, ferry)).toBe(`# Four things need you. The rest went on without you.

In 9½ hours 9 problems came, 6 repairs were proven, and 1 did not hold.
Since yesterday, 23:10.

## Decide

- harbour/51: Downloads run out of disk while they unpack.
  - words: no space left on device while unpacking [archive]
  - counted: 188 errors since 03:12, all from 1.0.4.
  - lately: In the last 24 hours 188 errors came.
  - without you: It waits, and about 34 more errors come an hour.
  - choices: repair | only count | later
- harbour/48: too many requests: [registry]
  - counted: 240 errors since 24 December, from 3 versions.
  - said: "Wait and try again, or download from the mirror instead?" by mender-1, 07:52
  - without you: The agent stands still.
  - choices: Wait (its own pick) | Use the mirror | later
- tram: Five repairs of one kind held. May the next go without you?
  - kind: a picture that is gone
  - without you: The next one waits for you.
  - choices: yes, at most 3 a day | no | later

## Check

- tram/49, failed: cannot read parentNode of null
  - stands: The repair in 2.31.0 did not hold: 6 errors came after it, where 6 were expected without it.
  - without you: It waits, and about 6 more errors come a day.
  - choices: repair | only count | later

## Look

- harbour/42, proven: The licence file is written again.
  - stands: 31 errors were expected after 1.0.4, and none came.
  - lately: In the last 24 hours about 31 errors were expected, and none came.
- tram/46, proving 1 of 3: Downloads run out of disk while they unpack.
  - stands: No error came in 300 runs of 4.8.1. It is proven about 14:40, if none comes.
- harbour/50, in hand: An unknown error in the step "unpack".
  - stands: An agent has it, and gave a sign 40 seconds ago. It went onto the queue by itself.

## Who used it in November

| Project | Used by | Came back | Three months in a row |
| --- | --- | --- | --- |
| harbour | about 9,655 repositories | 95 % | about 8,612 |
| tram | 5,168 visitors | 8 % | 213 |
| ferry | 612 visits | not asked there | not asked there |
`)
  })
})

const numbers = (page: ReturnType<typeof pageOf>) =>
  Object.fromEntries(
    page.parts.map(({ name, things }) => [
      name,
      things.map(({ project, number }) =>
        number === undefined ? project : `${project}/${number}`,
      ),
    ]),
  )

const mores = (page: ReturnType<typeof pageOf>) =>
  page.parts.map(({ more }) => more && Wording.text(more))

/** So many problems, of which four are told. */
const many = (all: number) => ({ all, first: costing(5, 4, 3, 2) })

/** Problems that cost so many errors an hour each. */
const costing = (...errors: number[]) =>
  errors.map((each, nth) =>
    problem(nth + 1, { rate: { errors: each, during: HOUR, silentFor: 0 } }),
  )

// pages.md, "In every state"
describe('the first page', () => {
  it('is short when nothing needs anybody, and still tells who uses what', () => {
    expect(textOf(answer('ferry', {}))).toBe(`# Nothing needs you.

In 9½ hours no problem came. The last message came 2 seconds ago.
Since yesterday, 23:10.

## Who used it in November

| Project | Used by | Came back | Three months in a row |
| --- | --- | --- | --- |
| ferry | 612 visits | not asked there | not asked there |
`)
  })

  it('says that no message came yet, before the first project and before its first message', () => {
    const silent = answer('ferry', {}, { lastMessage: null })

    expect(textOf()).toContain('# No message came yet.')
    expect(textOf(silent)).toContain('# No message came yet.')
    expect(textOf(silent, harbour)).toContain('# Two things need you.')
  })

  // docs/specs/004-interface-design/pages.md, "The first page is the handover"
  it('says at home how the first project begins, for as long as there is none', () => {
    const at = 'http://localhost:8787'

    expect(PageText.of(FirstPage.of([], since, clock, at))).toBe(`# No project yet.

An agent sets up the first one, with a few words of yours.

## To begin a project

Set up Reflex for the project in this repository, by these steps:
https://github.com/webbertakken/reflex/blob/main/docs/instructions/set-up-telemetry.md

Its address at Reflex: http://localhost:8787/<name>
That name is short and plain, such as harbour.
REFLEX_URL: http://localhost:8787
This Reflex runs on this machine, hears nothing else, and asks for no key.
`)
    expect(PageText.of(FirstPage.of([ferry], since, clock, at))).toBe(textOf(ferry))
  })

  it('has no table without a row', () => {
    expect(textOf()).not.toContain('|')
    expect(textOf({ project: 'harbour', news: null })).not.toContain('|')
  })

  it('goes by the last message of any project', () => {
    const old = answer('ferry', {}, { lastMessage: now - DAY })

    expect(textOf(old)).toContain('# Nothing needs you, but no message came for one day.')
    expect(textOf(old, answer('tram', {}))).toContain('# Nothing needs you.\n')
  })

  it('never takes projects that do not answer for ones that never told anything', () => {
    const silent = { project: 'harbour', news: null }

    expect(textOf(silent)).toContain(
      '# No project answers.\n\nNothing is known here until one does.',
    )
    expect(textOf(silent, answer('ferry', {}))).toContain('# Nothing needs you.')
  })

  it('names a project that did not answer, and counts nothing of it', () => {
    const page = pageOf({ project: 'harbour', news: null }, answer('ferry', {}))

    expect(page.silent.map(Wording.text)).toEqual([
      'Harbour did not answer, so nothing of it is counted here.',
    ])
    expect(page.usage.map(({ project }) => project)).toEqual(['ferry'])
    expect(PageText.of(page)).toContain(
      'Since yesterday, 23:10.\nHarbour did not answer, so nothing of it is counted here.\n',
    )
  })

  it('says days before that a project will have told all that it may', () => {
    const messages = { month: 2026 * 12 + 11, came: 900, refused: 0, nearest: 900 }
    const [near, far] = [answer('ferry', {}, { messages }), answer('tram', {})]
    const page = pageOf({ ...near, most: 1000 }, { ...far, most: 1000 }, near)

    expect(page.nearing.map(Wording.text)).toEqual([
      'ferry told 900 of the 1,000 messages that it may in December. After those the rest is refused.',
    ])
    expect(PageText.of(page)).toContain('\nferry told 900 of the 1,000 messages')
  })

  it('puts first what waiting costs most, whichever project it is of', () => {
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
      '10 more need you at harbour.',
      '1 more needs you at harbour.',
      '1 more goes on without you at harbour.',
    ])
    expect(PageText.of(page)).toContain(
      '\n- 10 more need you at harbour.\n  - more: reflex show harbour\n',
    )
  })

  it('says at which projects there is more, and only at those', () => {
    const asked = { trusts: [{ kind: 'x', held: 5 }] }
    const page = pageOf(
      answer('harbour', { new: costing(9, 8), asking: costing(1) }),
      answer('ferry', { new: costing(7) }),
      answer('tram', { new: costing(6, 5) }, asked),
    )

    expect(numbers(page)).toEqual({ Decide: ['harbour/1', 'harbour/2', 'ferry/1', 'tram/1'] })
    expect(mores(page)).toEqual(['3 more need you: 1 at harbour, and 2 at tram.'])
  })

  it('looks at one of each kind first, and then at more of them', () => {
    const page = pageOf(
      answer('harbour', { proven: costing(1, 1, 1), waiting: costing(1) }),
      answer('tram', { proven: costing(1), 'in hand': costing(1, 1) }),
    )

    expect(numbers(page)).toEqual({
      Look: ['harbour/1', 'harbour/2', 'tram/1', 'harbour/1'],
    })
    expect(mores(page)).toEqual(['3 more go on without you: 1 at harbour, and 2 at tram.'])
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
      { users: 'visitors', used: { by: 1, fresh: null, cameBack: null, threeMonths: null } },
      ['1 visitor', 'not known', 'not known'],
    ],
    [
      { users: 'repositories', used: { by: null, fresh: null, cameBack: null, threeMonths: null } },
      ['not known', 'not known', 'not known'],
    ],
    [
      { users: 'repositories', used: { by: 0.4, fresh: null, cameBack: 1.02, threeMonths: 12.4 } },
      ['about 0 repositories', '100 %', 'about 12'],
    ],
    [
      { users: 'repositories', used: { by: 7, fresh: null, cameBack: -0.02, threeMonths: 0 } },
      ['about 7 repositories', '0 %', 'about 0'],
    ],
    [
      { users: 'visits', used: { by: null, fresh: null, cameBack: null, threeMonths: null } },
      ['not known', 'not asked there', 'not asked there'],
    ],
  ] satisfies [Partial<News>, string[]][])(
    'is told in the words of its project: %j',
    (news, told) => {
      const usage = usageOf(news)

      expect(
        [usage?.by, usage?.cameBack, usage?.threeMonths].map((says) => says && Wording.text(says)),
      ).toEqual(told)
    },
  )

  it('is when each project last told anything, until one of them has a whole month behind it', () => {
    const [young, silent, old] = [
      answer('tram', {}, { used: null }),
      answer('quay', {}, { used: null, lastMessage: null }),
      answer('ferry', {}),
    ]

    expect(textOf(young, silent)).toContain(`## Who uses it

Who used them is told once a whole month is over.

| Project | Last message |
| --- | --- |
| tram | `)
    expect(textOf(young, silent)).toContain('| quay | none yet |\n')
    expect(textOf(young, old)).toContain('| tram | no whole month yet | not known | not known |')
    expect(pageOf().early).toBeNull()
  })

  it('is of the last whole month, also in January', () => {
    const january = Clock.at(Date.parse('2027-01-01T00:00:00Z'), 'UTC')

    expect(FirstPage.of([], since, january).month).toBe('December')
  })
})
