import { FirstPage } from '@reflex/handover'
import { answer, clock, inHand, now, problem, repairedIn, since } from '@reflex/handover/night'
import { Task } from '@reflex/tasks'
import { describe, expect, it } from 'vitest'
import { PageHtml } from './page.ts'
import { readOf } from './read-page.ts'

const HOUR = 3_600_000

const files = {
  sentences: '/_/sentences.woff2',
  mono: '/_/mono.woff2',
  script: '/_/page.js',
  wayIn: '/_/way-in.js',
  account: '/_/account.js',
  lines: '/_/lines.js',
}

const drawn = (problems: Parameters<typeof answer>[1]) =>
  PageHtml.of(FirstPage.of([answer('harbour', problems)], since, clock), {
    files,
    zone: 'UTC',
    asked: {},
  })

const columnsIn = (page: string) =>
  [...page.matchAll(/<h3>(Working now|Being watched|Held|Over by itself)<\/h3>([^]*?)<\/ul>/g)].map(
    ([, name = '', rows = '']) => [
      name,
      [...rows.matchAll(/data-state="(\w+)"[^]*?class="far[^>]*>([^]*?)<\/(?:p|div)>/g)].map(
        ([, state, far = '']) => [state, readOf(far).trim()],
      ),
    ],
  )

const left = Task.after(
  Task.put('repair', since),
  { does: 'take', agent: 'mender-1' },
  now - 3 * HOUR,
)
if ('refused' in left) throw new Error(left.refused)

const proof = {
  state: 'being proven',
  expected: 1,
  thirds: 1,
  needed: 900,
  since: now - 3 * HOUR,
} as const

const barOf = (standing: Parameters<typeof problem>[1]) =>
  /class="there" d="M0 3H(\d+)"/.exec(
    drawn({ repaired: [problem(4, { task: repairedIn('1.0.5'), ...standing })] }),
  )?.[1]

const farOf = (standing: NonNullable<Parameters<typeof problem>[1]>['standing']) =>
  readOf(
    drawn({
      repaired: [problem(4, { task: repairedIn('1.0.5'), ...(standing && { standing }) })],
    }),
  )

// docs/specs/004-interface-design/parts.md, "Work in hand"
describe('what agents do', () => {
  it('is what they work on, what is watched, and what held, each with how far it is', () => {
    const page = drawn({
      'in hand': [problem(1, { task: inHand() }), problem(2, { task: left.task })],
      waiting: [problem(3, { task: Task.put('repair', since) })],
      repaired: [problem(4, { task: repairedIn('1.0.5'), standing: { ...proof, runs: 300 } })],
      proven: [
        problem(5, {
          first: since - 2 * HOUR,
          task: repairedIn('1.0.5'),
          standing: { state: 'proven', expected: 9 },
        }),
      ],
    })

    expect(columnsIn(page)).toEqual([
      [
        'Working now',
        [
          ['working', 'An agent has worked on it for 1 hour.'],
          ['silent', 'An agent has it, and gave no sign for 3 hours.'],
          ['waiting', 'It waits for an agent.'],
        ],
      ],
      ['Being watched', [['watched', 'Proven about 14:40, if no error comes.']]],
      ['Held', [['held', 'Repaired within 2 hours, and it held.']]],
    ])
  })

  it('draws how much of a proof is there', () => {
    expect(barOf({ standing: { ...proof, runs: 300 } })).toBe('33')
    expect(barOf({ standing: { ...proof, runs: 2000 } })).toBe('100')
    expect(barOf({ standing: { state: 'repaired' } })).toBeUndefined()
    expect(barOf({ standing: { ...proof, needed: Infinity, runs: 47 } })).toBeUndefined()
  })

  it('says so when a repair did not run yet, or can never be proven', () => {
    expect(farOf({ state: 'repaired' })).toContain('The repair is out, and nobody ran it since.')
    expect(farOf({ ...proof, needed: Infinity, runs: 47 })).toContain(
      'It holds so far, and came too seldom to prove it.',
    )
    expect(farOf({ ...proof, runs: 9, isUnforeseen: true })).toContain(
      'It holds so far, and came too seldom to say when it is proven.',
    )
  })
})

// docs/specs/007-problems/problems.md, "Closed by itself"
describe('what is over by itself', () => {
  const over = problem(8, {
    standing: { state: 'closed' },
    closing: {
      at: now - HOUR,
      version: '1.0.5',
      byItself: { runs: 400, during: 9 * HOUR },
      ended: null,
      isOpened: false,
    },
  })
  const stands =
    'Reflex closed it, for none came in 400 runs of newer versions. If an error comes again, it is open again.'

  it('says why, and can be opened again', () => {
    const page = drawn({ closed: [over] })

    expect(columnsIn(page)).toEqual([['Over by itself', [['closed', stands]]]])
    expect(page).toContain('What is over')
    expect(page).toContain('Open it again')
  })

  it('stands beside what agents repaired, under one name', () => {
    const held = problem(9, {
      standing: { state: 'proven', expected: 9 },
      task: repairedIn('1.0.5'),
    })
    const page = drawn({ closed: [over], proven: [held] })

    expect(columnsIn(page).map(([name]) => name)).toEqual(['Held', 'Over by itself'])
    expect(page).toContain('What agents repaired')
  })
})
