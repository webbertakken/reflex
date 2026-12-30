import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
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
  pulseOf,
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
    expect(textOf(harbour, tram, ferry)).toBe(`# harbour is failing. Four things need you.

In 9½ hours 9 problems came, 6 repairs were proven, and 1 did not hold.
Since yesterday, 23:10.

## Projects

- harbour, failing: Errors go on: 188 in 24 hours, and about 34 more an hour. About one in 51 times it went wrong. An agent works on one problem. One repair held.
  - counted: about 8,204 repositories this month, 9,655 last month. Errors came in 6 of 24 hours, and it ran in all of them.
- tram, well: 6 errors came of what is repaired by now. One repair is watched.
  - counted: about 311 visitors in 24 hours, 52 % more than the day before. Errors of what is repaired by now came in 2, and it ran in all of them.
- ferry, well: No error in 24 hours.
  - counted: 612 visits in 24 hours, as many as the day before.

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
  it('is short when nothing needs anybody, and still tells how each project is', () => {
    expect(textOf(answer('ferry', {}))).toBe(`# All is well. Nothing needs you.

In 9½ hours no problem came. The last message came 2 seconds ago.
Since yesterday, 23:10.

## Projects

- ferry, well: No error in 24 hours.
  - counted: 612 visits in 24 hours, as many as the day before.
`)
  })

  it('says that no message came yet, before the first project and before its first message', () => {
    const silent = answer('ferry', {}, { lastMessage: null })

    expect(textOf()).toContain('# No message came yet.')
    expect(textOf(silent)).toContain('# No message came yet.')
    expect(textOf(silent, harbour)).toContain('# harbour is failing. Two things need you.')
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

  it('tells what it can of a project of which there were too many to count', () => {
    const vital = { counts: 'repositories', each: [null], lately: null } as const
    const of = (ran: number) => textOf(answer('ferry', {}, { pulse: pulseOf(vital, { ran }) }))

    expect(of(0)).toContain('  - counted: Ran in 0 of 24 hours.\n')
    expect(of(1)).not.toContain('counted')
  })

  it('has no list of projects without one', () => {
    expect(textOf()).not.toContain('## Projects')
  })

  it('goes by the last message of any project', () => {
    const old = answer('ferry', {}, { lastMessage: now - DAY })

    expect(textOf(old)).toContain('# No message came for one day. Nothing needs you.')
    expect(textOf(old, answer('tram', {}))).toContain('# All is well. Nothing needs you.\n')
  })

  it('never takes projects that do not answer for ones that never told anything', () => {
    const silent = { project: 'harbour', news: null }

    expect(textOf(silent)).toContain(
      '# No project answers.\n\nNothing is known here until one does.',
    )
    expect(textOf(silent, answer('ferry', {}))).toContain(
      '# harbour did not answer. Nothing needs you.',
    )
  })

  it('names a project that did not answer, and counts nothing of it', () => {
    const page = pageOf({ project: 'harbour', news: null }, answer('ferry', {}))

    expect(page.lanes.map(({ project, word }) => [project, word])).toEqual([
      ['harbour', 'No answer'],
      ['ferry', 'Well'],
    ])
    expect(PageText.of(page)).toContain(
      '- harbour, no answer: Nothing of it is counted here.\n- ferry',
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

    expect(Wording.text(page.headline)).toBe('All is well. 17 things need you.')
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

    expect(lines.filter((line) => line.startsWith('## '))).toEqual(['## Projects', '## Decide'])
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
