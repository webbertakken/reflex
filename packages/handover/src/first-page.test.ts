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
  rateOf,
  repairedIn,
  since,
  tram,
  why,
  quiet,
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
    expect(textOf(harbour, tram, ferry))
      .toBe(`# harbour and tram are failing. Three things need you.

Six repairs held at harbour, and one at tram did not. Agents work on one thing now. One more can wait.
Since yesterday, 23:10.

## Projects, the worst first, in the last 24 hours

- harbour, failing: Problem 51 goes on, and waits for you. The last one came within the last hour.
  - all of it: reflex show harbour/51
  - counted: about 8,204 repositories this month, last month 9,655. Errors came in 6 of 24 hours.
- tram, failing: Problem 49 goes on, and waits for you. The last one came within the last hour.
  - all of it: reflex show tram/49
  - counted: about 311 visitors, the day before 204. Errors of what is repaired by now came in 2.
- ferry, well
  - counted: 612 visits, the day before 604.

Autofix is off, so each problem waits for you. Turn it on at harbour, tram, and ferry.

## Decide

- harbour/51: Downloads run out of disk while they unpack.
  - how bad: 188 errors in 24 hours, about 1 in 5 runs. The last one came within the last hour, and more come.
  - words: no space left on device while unpacking [archive]
  - without you: It stays broken, and about 34 more errors come an hour.
  - choices: repair (best, for it goes on) | only count | later
- tram/49, failed: Cannot read parentNode of null.
  - how bad: 6 errors in 24 hours, about 1 in 5 runs. The last one came within the last hour, and more come.
  - stands: Its repair did not hold.
  - without you: It stays broken, and about 6 more errors come a day.
  - choices: repair (best, for it goes on) | only count | later
- harbour/48: Too many requests: [registry].
  - how bad: 120 errors in 24 hours, about 1 in 11 runs. The last one came within the last hour, and more come.
  - said: "Wait and try again, or download from the mirror instead?" by mender-1, 07:52
  - without you: The agent stands still.
  - choices: Wait (its own pick) | Use the mirror | later

## Can wait

Nobody works on it.

- tram: Five repairs of one kind held. May the next go without you?
  - kind: a picture that is gone
  - without you: The next one waits for you.
  - choices: yes, at most 3 a day | no | later

## Look

- harbour/42, proven: The licence file is written again.
  - stands: Repaired within 1 minute, and it held.
- tram/46, proof 1 of 3: Downloads run out of disk while they unpack.
  - stands: Proven about 14:40, if no error comes.
- harbour/50, in hand: Something went wrong in the step "unpack".
  - stands: An agent has worked on it for 1 hour. It went onto the queue by itself.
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

/** A problem that goes on, and that one in so many meets. */
const meeting = (number: number, each: number) =>
  problem(number, {
    versions: [{ version: { name: '1.0.4', cameOut: since }, errors: 9, runs: 9 * each }],
    rate: rateOf(9, HOUR),
  })

/** Problems that cost so many errors an hour each. */
const costing = (...errors: number[]) =>
  errors.map((each, nth) => problem(nth + 1, { rate: rateOf(each, HOUR) }))

const quietOnes = (...all: number[]) =>
  all.map((number) => problem(number, { rate: rateOf(1, 9 * HOUR) }))

const looksInto = (...facts: Parameters<typeof why>[0][]) => {
  const first = facts.map((fact) => why(fact, 6, [{ does: 'take', agent: 'finder-1' }]))
  const none = { all: 0, first: [] }
  const whys = { asking: none, answered: none, waiting: none }
  return { whys: { ...whys, 'in hand': { all: first.length, first } } }
}

const waitingOf = (...answers: Answer[]) => {
  const part = pageOf(...answers).parts.find(({ name }) => name === 'Can wait')
  return [part?.works, part?.things.map(({ agent }) => agent)]
}

const errorsOf = (number: number) => ({ problem: number, name: 'errors' }) as const

// pages.md, "In every state"
/** A project in whose daybook somebody wrote. */
const wrote = (project: string) => ({ project, most: 1000, news: { ...quiet, hasNotes: true } })

describe('the first page', () => {
  it('leads to the daybook once anybody wrote in that', () => {
    expect(pageOf({ ...wrote('tram'), news: quiet }).daybook).toBeNull()
    expect(pageOf(wrote('tram')).daybook).toBe('/tram/days')
    const both = [wrote('tram'), { ...wrote('ferry'), news: null }]
    expect(pageOf(...both).daybook).toBe('/_/days')
    expect(textOf(...both)).toContain('- daybook: /_/days')
  })

  it('is short when nothing needs anybody, and still tells how each project is', () => {
    expect(textOf(answer('ferry', {}))).toBe(`# All is well. Nothing needs you.

No new problem came. No agent works now. The last message came 2 seconds ago.
Since yesterday, 23:10.

## Projects in the last 24 hours

- ferry, well
  - counted: 612 visits, the day before 604.

Autofix is off, so each problem waits for you. Turn it on at ferry.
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

    expect(PageText.of(FirstPage.of([], since, clock, at))).toBe(`# Now tell your agent.

Paste the words below to it. This page goes on by itself.

## To begin a project

- now: Paste these words to your agent. Do it in the repository of your project. Your agent counts errors and use first, and then asks you what else is worth counting.
- later: Use your project once. Release it with Reflex in it, and open or run it. That sends its first message, which shows here by itself.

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
    expect(textOf()).not.toContain('## Projects in the last 24 hours')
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
      'ferry sent 900 of the 1,000 messages that it may send in December. After those the rest is refused.',
    ])
    expect(PageText.of(page)).toContain('\nferry sent 900 of the 1,000 messages')
  })

  it('puts first what goes on and most people meet, whichever project it is of', () => {
    const slow = answer('ferry', { new: [meeting(1, 90), meeting(2, 40)], back: [meeting(3, 60)] })
    const fast = answer('tram', { asking: costing(0), back: [meeting(2, 50)] })

    expect(numbers(pageOf(slow, fast))).toEqual({
      Decide: ['ferry/2', 'tram/2', 'ferry/3', 'ferry/1', 'tram/1'].slice(0, 4),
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
          closed: NONE,
          proven: many(5),
          repaired: NONE,
          'in hand': NONE,
          waiting: NONE,
        },
        pressing: { new: 9, back: 3 },
        trusts: [{ kind: 'x', held: 5 }],
      },
    )
    const page = pageOf(crowd)

    expect(Wording.text(page.headline)).toBe('All is well. Twelve things need you.')
    expect(page.parts.map(({ things }) => things.length)).toEqual([4, 1, 4])
    expect(mores(page)).toEqual([
      '8 more need you at harbour.',
      '4 more can wait at harbour.',
      '1 more at harbour.',
    ])
    expect(PageText.of(page)).toContain(
      '\n- 8 more need you at harbour.\n  - more: reflex show harbour\n',
    )
  })

  it('says at which projects there is more, and only at those', () => {
    const asked = { trusts: [{ kind: 'x', held: 5 }] }
    const page = pageOf(
      answer('harbour', { new: costing(9, 8), asking: costing(1) }),
      answer('ferry', { new: costing(7) }),
      answer('tram', { new: costing(6, 5) }, asked),
    )

    expect(numbers(page)).toEqual({
      Decide: ['harbour/1', 'harbour/2', 'ferry/1', 'tram/1'],
      'Can wait': ['tram'],
    })
    expect(mores(page)).toEqual(['2 more need you: 1 at harbour, and 1 at tram.', null])
  })

  it('says whether anybody works on what can wait, once for all of them', () => {
    expect(waitingOf(answer('tram', { new: quietOnes(1) }))).toEqual([
      'Nobody works on it.',
      [undefined],
    ])
    expect(waitingOf(answer('tram', { new: quietOnes(1, 2) }))[0]).toBe(
      'Nobody works on any of these.',
    )
    expect(waitingOf(answer('tram', { new: quietOnes(1, 2) }, looksInto(errorsOf(2))))).toEqual([
      'Nobody works on the other.',
      expect.arrayContaining([undefined, 'finder-1']),
    ])
    expect(waitingOf(answer('tram', { new: quietOnes(1, 2, 3) }, looksInto(errorsOf(2))))[0]).toBe(
      'Nobody works on the others.',
    )
    expect(waitingOf(answer('tram', { new: quietOnes(1) }, looksInto(errorsOf(1))))[0]).toBeNull()
    // A question about something else of the project says nothing of what can wait.
    const month = { month: 24_322, name: 'used' } as const
    expect(waitingOf(answer('tram', { new: quietOnes(1) }, looksInto(month)))[0]).toBe(
      'Nobody works on it.',
    )
  })

  it('looks at one of each kind first, and then at more of them', () => {
    const page = pageOf(
      answer('harbour', { proven: costing(1, 1, 1), waiting: costing(1) }),
      answer('tram', { proven: costing(1), 'in hand': costing(1, 1) }),
    )

    expect(numbers(page)).toEqual({
      Look: ['harbour/1', 'harbour/2', 'harbour/3', 'tram/1', 'tram/2', 'harbour/1'],
    })
    expect(mores(page)).toEqual(['1 more at tram.'])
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
  - stands: The repair is out, and nobody ran it since.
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
      '## Projects in the last 24 hours',
      '## Decide',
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
