import type { FaultShown, LinesCounted } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { ErrorsPage } from './errors-page.ts'
import { LinesTime, type FaultsLookedFor } from './lines-asked.ts'

const now = Date.parse('2026-12-26T10:00:00Z')
const HOUR = 3_600_000
const clock = Clock.at(now, 'UTC')

const nothing: FaultsLookedFor = {
  within: null,
  since: null,
  until: null,
  levels: [],
  from: [],
  notFrom: [],
  words: null,
  order: 'last',
  withAll: false,
}

const none = { debug: 0, info: 0, warn: 0, error: 0 }
const counted: LinesCounted = {
  strip: [{ debug: 1, info: 2, warn: 1, error: 2 }, ...Array.from({ length: 95 }, () => none)],
  levels: { debug: 0, info: 1200, warn: 1, error: 2 },
  sources: [{ name: 'harbour-api', isLasting: false, came: 3 }],
  notKept: [],
  open: 1,
  lastLine: now,
}
const fault: FaultShown = {
  number: 7,
  words: 'no room for <num>',
  row: 'no room for 3',
  arose: 'berths.ts:4 in moor',
  level: 'error',
  state: 'came back',
  first: now - 5 * HOUR,
  last: now - HOUR,
  all: 9,
  times: 3,
  course: [3],
  sources: [{ name: 'harbour-api', came: 3 }],
  levels: { ...none, error: 3 },
}

const pageOf = (
  asked: Partial<FaultsLookedFor> = {},
  query = '',
  of: {
    readonly counted?: Partial<LinesCounted>
    readonly faults?: readonly FaultShown[]
    readonly many?: number
  } = {},
) => {
  const all = { ...nothing, ...asked }
  const faults = of.faults ?? [fault]
  return ErrorsPage.of(
    {
      project: 'mona/harbour',
      list: '/errors',
      asked: all,
      time: LinesTime.of(all, now),
      query: [...new URLSearchParams(query)],
      clock,
    },
    { counted: { ...counted, ...of.counted }, found: { faults, many: of.many ?? faults.length } },
  )
}

describe('the page of errors', () => {
  it('has a row for each fault', () => {
    expect(pageOf().faults).toEqual([
      {
        number: 7,
        level: 'error',
        state: 'came back',
        words: [
          { text: 'no room for ', isBlank: false },
          { text: '<num>', isBlank: true },
        ],
        arose: 'berths.ts:4 in moor',
        source: 'api',
        times: '3',
        course: [3],
        last: '1 hour ago',
        first: '5 hours ago',
        to: '/errors/7?',
      },
    ])
  })

  it('says how many sources a fault has, and how many faults it does not show', () => {
    const two = { ...fault, sources: [...fault.sources, { name: 'jobs', came: 1 }] }
    const page = pageOf({}, '', { faults: [two], many: 1201 })

    expect(page.faults[0]?.source).toBe('2 sources')
    expect(page.more).toBe('1,200 more faults. Look for fewer to see them.')
    expect(pageOf({}, '', { faults: [{ ...fault, sources: [] }] }).faults[0]?.source).toBe('')
  })

  it('says so when there is none, and whether that is so for what was looked for', () => {
    const empty = { faults: [] }

    expect(pageOf().none).toBeNull()
    expect(pageOf({}, '', empty).none).toBe(
      'Nothing went wrong in mona/harbour in the last 24 hours.',
    )
    const narrowed = 'Nothing in the last 7 days is like that.'
    expect(pageOf({ within: '7d', words: 'tide' }, '', empty).none).toBe(narrowed)
    expect(pageOf({ within: '7d' }, 'from=api', empty).none).toBe(narrowed)
    expect(pageOf({ within: '7d', levels: ['warn'] }, '', empty).none).toBe(narrowed)
  })

  it('leads to every other time, and says which it is about', () => {
    const page = pageOf({ within: '1h' }, 'within=1h&words=tide')

    expect(page.time).toBe('the last hour')
    expect(page.times.map(({ name, isOn }) => [name, isOn])).toContainEqual(['1h', true])
    expect(page.times[4]).toEqual({ name: '30d', isOn: false, to: '?words=tide&within=30d' })
    const [since, until] = [now - 3 * HOUR, now - HOUR]
    expect(pageOf({ since, until }).time).toBe('07:00 to 09:00')
    expect(pageOf({ since: now - 72 * HOUR }).time).toBe('23 December to 10:00')
  })

  it('has a column for each stretch of its time, which leads there', () => {
    const [first, second] = pageOf({}, 'within=24h&from=api').columns

    expect(first).toEqual({
      error: 2,
      warn: 1,
      rest: 3,
      says: '10:01: 2 errors, 1 warning, 3 others',
      to: '?from=api&since=2026-12-25T10%3A01%3A00.000Z&until=2026-12-25T10%3A16%3A00.000Z',
    })
    expect(second?.says).toBe('10:16: 0 errors, 0 warnings, 0 others')
    expect(pageOf().edges).toEqual(['10:01', '16:01', '22:01', '04:01'])
  })

  it('has errors and warnings ticked at first, and each tick turns one round', () => {
    const levels = pageOf().levels

    expect(levels.map(({ name, isOn, to }) => [name, isOn, to])).toEqual([
      ['error', true, '/errors?level=warn'],
      ['warn', true, '/errors?level=error'],
      ['info', false, '/errors?level=error%2Cwarn%2Cinfo'],
      ['debug', false, '/errors?level=error%2Cwarn%2Cdebug'],
    ])
    expect(pageOf({ levels: ['error'] }, 'level=error').levels[0]?.to).toBe('/errors?')
  })

  it('ticks sources, the lasting ones apart from those that pass', () => {
    const sources = [
      { name: 'api', isLasting: true, came: 1 },
      { name: 'test-1', isLasting: false, came: 9 },
    ]
    const page = pageOf({ from: ['api'] }, 'from=api', { counted: { sources } })

    expect(page.sources).toMatchObject([{ name: 'api', isOn: true, to: '/errors?' }])
    expect(page.passing).toMatchObject([
      { name: 'test-1', isOn: false, to: '/errors?from=api&from=test-1' },
    ])
    expect(pageOf().passing).toEqual([])
  })

  it('lists 50 sources, and counts the others', () => {
    const sources = Array.from({ length: 52 }, (_, nth) => ({
      name: `s-${nth}`,
      isLasting: false,
      came: 1,
    }))

    expect(pageOf({}, '', { counted: { sources } }).quieter).toBe('2 quieter sources not listed')
    expect(pageOf({}, '', { counted: { sources: sources.slice(1) } }).quieter).toBe(
      '1 quieter source not listed',
    )
    expect(pageOf().quieter).toBeNull()
  })

  it('names each choice that can be taken away', () => {
    const page = pageOf(
      { words: 'tide' },
      'words=tide&from=api&not-from=web&field=ship:Ada: 2&not-field=part:mail',
    )

    expect(page.chips.map(({ says }) => says)).toEqual([
      'source: api',
      'not source: web',
      'ship: Ada: 2',
      'not part: mail',
    ])
    expect(page.chips[0]?.to).toBe(
      '/errors?words=tide&not-from=web&field=ship%3AAda%3A+2&not-field=part%3Amail',
    )
    expect(page.rest.map(([name]) => name)).toEqual(['from', 'not-from', 'field', 'not-field'])
  })

  it('can stand in another order, and show those that were set aside', () => {
    const page = pageOf({ order: 'most', withAll: true }, 'order=most&all=yes')

    expect(page.orders.find(({ isOn }) => isOn)?.says).toBe('Most lines')
    expect(page.all).toEqual({ isOn: true, to: '?order=most' })
    expect(pageOf().all).toEqual({ isOn: false, to: '?all=yes' })
  })
})

describe('the text of it', () => {
  it('has the same facts', () => {
    const text = ErrorsPage.text(pageOf())

    expect(text).toContain('# Errors in mona/harbour, the last 24 hours\n\n1 fault is open.')
    expect(text).toContain(
      '- levels: error 2 (asked for), warn 1 (asked for), info 1,200, debug 0\n- sources: harbour-api 3\n',
    )
    expect(text).toContain(
      '- 7 error, came back: `no room for <num>` at berths.ts:4 in moor, from api: 3 times, last 1 hour ago, first 5 hours ago',
    )
  })

  it('says what was looked for, and what is not shown', () => {
    const sources = Array.from({ length: 52 }, (_, nth) => ({
      name: `s-${nth}`,
      isLasting: false,
      came: 1,
    }))
    const some = pageOf({ words: 'tide' }, 'words=tide&from=api', {
      counted: { sources, open: 2 },
      many: 3,
    })
    const text = ErrorsPage.text(some)

    for (const says of [
      '2 faults are open',
      '- 2 quieter',
      '- only source: api',
      '- only with these words: tide',
      '2 more faults',
    ])
      expect(text).toContain(says)
    const nothingThere = pageOf({}, '', { faults: [], counted: { sources: [] } })
    expect(ErrorsPage.text(nothingThere)).toContain('Nothing went wrong in mona/harbour')
    expect(ErrorsPage.text(nothingThere)).not.toContain('- sources')
  })
})
