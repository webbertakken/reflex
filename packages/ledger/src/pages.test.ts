import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const DAY = 24 * 60 * 60 * 1000
const now = Date.parse('2026-12-26T12:00:00Z')

const vocabulary = {
  users: 'visits',
  steps: ['/'],
  events: { visit: { page: ['/', '/news', '/orders/[order]'] } },
}

const open = () => {
  const { publish, kept } = Ledger.open(memory(), { atHome: false })
  publish(JSON.stringify(vocabulary), now)
  const ledger = kept()
  if (ledger === null) throw new Error('nothing was published')

  return {
    ...ledger,
    breaks: (page?: string, at = now, by = 'person') =>
      ledger.take(
        JSON.stringify({ place: 'browser', version: '1.0.0', by, errors: [{ step: '/', page }] }),
        at,
      ),
    pages: () => ledger.problem(1)?.pages,
  }
}

// docs/specs/007-problems/problems.md, "One problem"
describe('the pages on which errors came', () => {
  it('stand beside their problem, the most common first, and split none', () => {
    const { breaks, pages, problem } = open()
    for (const page of ['/news', '/orders/[order]', '/orders/[order]', undefined]) breaks(page)

    expect(pages()).toEqual([
      { page: '/orders/[order]', errors: 2 },
      { page: '/news', errors: 1 },
    ])
    expect(problem(1)?.errors).toBe(4)
    expect(problem(2)).toBeNull()
  })

  it('are told with what happened as well, the most common first', () => {
    const { breaks, happenedThere } = open()
    for (const page of ['/news', '/', '/']) breaks(page)

    expect(happenedThere(now).erred.map(({ pages }) => pages)).toEqual([['/', '/news']])
  })

  it('are none of an error that a test caused', () => {
    const { breaks, pages } = open()
    breaks('/')
    breaks('/news', now, 'test')

    expect(pages()).toEqual([{ page: '/', errors: 1 }])
  })

  it('go 30 days after the last error there', () => {
    const { breaks, pages, sweep } = open()
    breaks('/')
    breaks('/news')
    breaks('/news', now + DAY)
    sweep(now + 30 * DAY)
    expect(pages()).toEqual([{ page: '/news', errors: 2 }])

    expect(sweep(now + 31 * DAY)).toBeNull()
    expect(pages()).toEqual([])
  })
})
