import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Column } from './sql.ts'

const MINUTE = 60_000
const DAY = 86_400_000
const start = Date.parse('2026-12-01T10:00:00Z')
const now = start + 30 * MINUTE

const many = <T>(count: number, one: (nth: number) => T): T[] =>
  Array.from({ length: count }, (_, nth) => one(nth))

const words = { ours: "can't load [file]", theirs: 'not your file: [file]' }

/** A project with so many problems of each owner, which came so often, two events that came and so many that never did. */
const project = ({ ours = 1, theirs = 0, often = 1, events = 1, former = 0, isNamed = true }) => {
  const sql = memory()
  const asked = { statements: 0, rows: 0 }
  const queries = new Map<string, Parameters<typeof sql.run>>()
  const times = new Map<string, number>()
  const counting: typeof sql = {
    ...sql,
    run: (statement, ...values) => {
      const rows = sql.run(statement, ...values)
      queries.set(statement, [statement, ...values])
      times.set(statement, (times.get(statement) ?? 0) + 1)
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
  if (isNamed) kept.takeNames(JSON.stringify({ names, groups }))

  for (const version of many(former, (nth) => `0.${nth}.0`)) {
    const message = { place: 'browser', version, by: 'person', runs: 1 }
    kept.take(JSON.stringify(message), start - 100 * DAY)
  }

  const tell = (errors: readonly object[], at: number): void => {
    const came = [
      ['ticket', 'buy', 'kind-0'],
      ['ticket', 'buy', 'kind-1'],
    ]
    const message = { place: 'browser', version: '1.0.0', by: 'person', runs: 1, errors }
    kept.take(JSON.stringify({ ...message, events: came }), at)
  }
  const errors = [
    ...many(ours, (page) => ({ step: `/page/${page}`, words: words.ours })),
    ...many(theirs, (page) => ({ step: `/page/${page}`, words: words.theirs })),
  ]
  for (const minute of many(often, (nth) => nth)) tell(errors, start + minute * MINUTE)

  const askedBy = (work: () => unknown) => {
    Object.assign(asked, { statements: 0, rows: 0 })
    work()
    return { ...asked }
  }
  /** How often this asks for the lines of code of a problem, and so for all of that problem. */
  const problemsReadBy = (work: () => unknown): number => {
    times.clear()
    work()
    return [...times].reduce(
      (sum, [query, count]) => sum + (/FROM spots/.test(query) ? count : 0),
      0,
    )
  }
  /** How the database goes about all that this asks of it. */
  const plansOf = (work: () => unknown): readonly string[] => {
    queries.clear()
    work()
    return [...queries.values()]
      .filter(([query]) => /^\s*(?:SELECT|WITH)/.test(query))
      .flatMap(([query, ...values]) => sql.run(`EXPLAIN QUERY PLAN ${query}`, ...values))
      .map((row) => Column.text(row, 'detail'))
  }
  return { ...kept, askedBy, problemsReadBy, plansOf }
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

  it('reads each problem that goes on once, to put it in its place and to show it', () => {
    const { news, happenedThere, problemsReadBy } = project({ ours: 5, often: 30 })

    expect(problemsReadBy(() => news(now - DAY, now, 5))).toBe(5)
    expect(problemsReadBy(() => happenedThere(now))).toBe(5)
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

  it('reads nothing of a version that nobody runs any more', () => {
    const isNamed = false
    const [few, lots] = [project({ former: 1, isNamed }), project({ former: 40, isNamed })]
    const pages = (of: typeof few) =>
      of.askedBy(() => {
        of.settle(now)
        of.news(now - DAY, now, 4)
      })

    expect(pages(lots)).toEqual(pages(few))
  })

  it('looks at the errors of one problem for what only that one has', () => {
    const { settle, plansOf } = project({ ours: 3 })

    expect(plansOf(() => settle(now)).filter((plan) => plan.startsWith('SCAN errors'))).toEqual([])
  })

  it('has one nothing for all who did nothing, which goes to the page once', () => {
    const [first, other] = project({}).happenedThere(now).daily

    expect(first?.by.person.days.at(-1)).toBe(1)
    expect(first?.by.agent).toBe(first?.by.pipeline)
    expect(other?.by.agent).toBe(first?.by.agent)
  })
})
