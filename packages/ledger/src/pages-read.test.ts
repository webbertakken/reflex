import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const MINUTE = 60_000
const DAY = 86_400_000
const start = Date.parse('2026-12-01T10:00:00Z')
const now = start + 30 * MINUTE

const many = <T>(count: number, one: (nth: number) => T): T[] =>
  Array.from({ length: count }, (_, nth) => one(nth))

const words = { ours: "can't load [file]", theirs: 'not your file: [file]' }

/** A project with so many problems of each owner, two events that came and so many that never did. */
const project = ({ ours = 1, theirs = 0, events = 1 }) => {
  const sql = memory()
  const asked = { statements: 0, rows: 0 }
  const counting: typeof sql = {
    ...sql,
    run: (statement, ...values) => {
      const rows = sql.run(statement, ...values)
      asked.statements += 1
      asked.rows += rows.length
      return rows
    },
  }
  const ledger = Ledger.open(counting, { atHome: false })
  const vocabulary = {
    users: 'visits',
    steps: many(40, (page) => `/page/${page}`),
    events: { ticket: { buy: ['kind-0', 'kind-1'], look: many(events, (nth) => `at-${nth}`) } },
    sentences: [
      { words: words.ours, owner: 'project' },
      { words: words.theirs, owner: 'user' },
    ],
  }
  ledger.publish(JSON.stringify(vocabulary), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const names = [{ name: 'Tickets', means: 'Somebody bought one.', events: [['ticket', 'buy']] }]
  const groups = [{ name: 'Sales', means: 'What people buy.', holds: ['Tickets'] }]
  kept.takeNames(JSON.stringify({ names, groups }))

  const tell = (errors: readonly object[]): void => {
    const came = [
      ['ticket', 'buy', 'kind-0'],
      ['ticket', 'buy', 'kind-1'],
    ]
    const message = { place: 'server', version: '1.0.0', by: 'person', runs: 1, errors }
    kept.take(JSON.stringify({ ...message, events: came }), start)
  }
  tell([
    ...many(ours, (page) => ({ step: `/page/${page}`, words: words.ours })),
    ...many(theirs, (page) => ({ step: `/page/${page}`, words: words.theirs })),
  ])

  const askedBy = (work: () => unknown) => {
    Object.assign(asked, { statements: 0, rows: 0 })
    work()
    return { ...asked }
  }
  return { ...kept, askedBy }
}

// docs/specs/004-interface-design/pages.md, "How fast"
describe('what a page reads', () => {
  it('asks about the errors of its users that it shows, and about no more of them', () => {
    const shown = 12
    const [few, lots] = [project({ theirs: shown }), project({ theirs: 40 - shown })]
    const pages = (of: typeof few) =>
      of.askedBy(() => {
        of.settle(now)
        of.project(now, shown)
      })

    expect(pages(lots).statements).toBe(pages(few).statements)
  })

  it('reads nothing of each event that never came', () => {
    const [few, lots] = [project({}), project({ events: 2000 })]
    const pages = (of: typeof few) =>
      of.askedBy(() => {
        of.news(now - DAY, now, 4)
        of.happenedThere(now)
      })

    expect(pages(lots)).toEqual(pages(few))
  })

  it('has one nothing for all who did nothing, which goes to the page once', () => {
    const [first, other] = project({}).happenedThere(now).daily

    expect(first?.by.person.days.at(-1)).toBe(1)
    expect(first?.by.agent).toBe(first?.by.pipeline)
    expect(other?.by.agent).toBe(first?.by.agent)
  })
})
