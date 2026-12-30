import type { FaultShown, LinesCounted } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { Clock } from './clock.ts'
import { ErrorsPage } from './errors-page.ts'
import { LinesAmong } from './lines-among.ts'
import { LinesTime, type FaultsLookedFor } from './lines-asked.ts'
import type { LinesWhose } from './lines-head.ts'
import { problem } from './night.ts'
import { Wording } from './wording.ts'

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
  oldestDay: null,
}
const fault: FaultShown = {
  number: 7,
  problem: null,
  looked: null,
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

const errorsIn = (faults: readonly FaultShown[]): number =>
  faults.filter(({ level }) => level === 'error').length

const pageOf = (
  asked: Partial<FaultsLookedFor> = {},
  query = '',
  of: {
    readonly counted?: Partial<LinesCounted>
    readonly faults?: readonly FaultShown[]
    readonly many?: number
    readonly errors?: number
    readonly projects?: LinesWhose['projects']
  } = {},
) => {
  const all = { ...nothing, ...asked }
  const faults = of.faults ?? [fault]
  return ErrorsPage.of(
    {
      project: 'mona/harbour',
      projects: of.projects ?? [{ name: 'mona/harbour', open: 1 }],
      list: 'errors',
      asked: all,
      time: LinesTime.of(all, now),
      query: [...new URLSearchParams(query)],
      clock,
    },
    {
      counted: [{ project: 'mona/harbour', counted: { ...counted, ...of.counted } }],
      found: [
        {
          project: 'mona/harbour',
          found: { faults, many: of.many ?? faults.length, errors: of.errors ?? errorsIn(faults) },
        },
      ],
    },
  )
}

const rowsIn = ({ groups }: ErrorsPage) => groups.flatMap(({ faults }) => faults)

const flagOf = (looked: FaultShown['looked']) => {
  const [row] = rowsIn(pageOf({}, '', { faults: [{ ...fault, state: 'ongoing', looked }] }))
  return [row?.state, row?.isUsual, row?.isYours]
}

describe('the page of errors', () => {
  it('has a row for each fault', () => {
    expect(rowsIn(pageOf())).toEqual([
      {
        number: 7,
        project: null,
        level: 'error',
        state: 'Came back',
        isUsual: false,
        isYours: false,
        problem: null,
        words: [
          { text: 'no room for ', isBlank: false },
          { text: '3', isBlank: true },
        ],
        arose: 'berths.ts:4 in moor',
        source: 'api',
        times: 3,
        course: [3],
        last: '1 hour ago',
        first: '5 hours ago',
        to: '/mona/harbour/errors/7?',
      },
    ])
  })

  it('says what an agent makes of one, and which waits for a person', () => {
    expect(flagOf(null)).toEqual(['Ongoing', true, false])
    expect(flagOf('answered')).toEqual(['Answered', false, false])
    expect(flagOf('asking')).toEqual(['Waits for you', false, true])
  })

  it('says what its problem says of one that is a problem, and leads there', () => {
    const page = pageOf({}, '', { faults: [{ ...fault, state: 'ongoing', problem: problem(51) }] })
    const [row] = rowsIn(page)

    expect(row?.problem?.number).toBe(51)
    expect(row).toMatchObject({ state: 'Repair it?', isUsual: false, to: '/mona/harbour/51' })
    expect(row?.words).toEqual([{ text: row?.problem?.says, isBlank: false }])
    expect(ErrorsPage.text(page)).toContain('- problem 51 error, repair it?: ')
    const usual = pageOf({}, '', { faults: [{ ...fault, state: 'ongoing' }] })
    expect(rowsIn(usual)[0]).toMatchObject({ state: 'Ongoing', isUsual: true })
  })

  it('does not call it well where no line ever came, for errors are read from lines', () => {
    const never = { counted: { lastLine: null }, faults: [] }
    const text = ErrorsPage.text(pageOf({}, '', never))

    expect(text).toMatch(/^# No line came yet\.\n/)
    expect(text).toContain('\n## To begin with it\n\nSee to it that the log lines of this project')
    expect(ErrorsPage.text(pageOf({ words: 'room' }, 'words=room', never))).toMatch(
      /^# No fault is like that\.\n/,
    )
    expect(ErrorsPage.text(pageOf({}, '', { faults: [] }))).toMatch(/^# Nothing failed in /)
  })

  it('says how many sources a fault has, and how many faults it does not show', () => {
    const two = { ...fault, sources: [...fault.sources, { name: 'jobs', came: 1 }] }
    const page = pageOf({}, '', { faults: [two], many: 1201 })

    expect(rowsIn(page)[0]?.source).toBe('2 sources')
    expect(page.more).toBe('1,200 more faults. Look for fewer to see them.')
    expect(rowsIn(pageOf({}, '', { faults: [{ ...fault, sources: [] }] }))[0]?.source).toBe('')
  })

  it('has the errors before the warnings, under how many of each differ', () => {
    const warning = { ...fault, number: 8, level: 'warn' as const }
    const of = { faults: [warning, fault], many: 90, errors: 1 }

    expect(pageOf({}, '', of).groups.map(({ says, faults }) => [says, faults[0]?.number])).toEqual([
      ['One error', 7],
      ['89 different warnings', 8],
    ])
    expect(ErrorsPage.text(pageOf({}, '', of))).toContain(
      '\n\n## 89 different warnings\n\n- 8 warn',
    )
  })

  it('says of none that it is new where all of them are, for the first sentence does', () => {
    const fresh = { ...fault, state: 'new' as const }
    const page = pageOf({}, '', { faults: [fresh, { ...fresh, number: 8 }] })

    expect(rowsIn(page).map(({ isUsual }) => isUsual)).toEqual([true, true])
    expect(page.now.below).toContain('All of them are new.')
    expect(rowsIn(pageOf({}, '', { faults: [fresh, fault] }))[0]?.isUsual).toBe(false)
  })

  it('leaves out where it arose if its words begin with that, or if it is what wrote it', () => {
    const aroseIn = (more: Partial<FaultShown>) =>
      rowsIn(pageOf({}, '', { faults: [{ ...fault, ...more }] }))[0]?.arose

    expect(aroseIn({ words: '[berths] no room', arose: 'berths' })).toBeNull()
    expect(aroseIn({ words: 'berths.ts:4 has no room', arose: 'berths.ts:4' })).toBeNull()
    expect(aroseIn({ arose: fault.sources[0]?.name ?? '' })).toBeNull()
    expect(
      ErrorsPage.text(pageOf({}, '', { faults: [{ ...fault, words: '[b] no', arose: 'b' }] })),
    ).toContain('`[b] no`, from')
  })

  it('says once that there is none, and leads to a longer time', () => {
    const empty = { faults: [] }
    const said = (...of: Parameters<typeof pageOf>) => Wording.text(pageOf(...of).now.says)

    expect(pageOf().longer).toBeNull()
    expect(said({}, '', empty)).toBe('Nothing failed in the last 24 hours.')
    expect(pageOf({}, '', empty).longer).toEqual({
      says: 'Look in the last 7 days',
      to: '?within=7d',
    })
    const narrowed = 'No fault is like that.'
    expect(said({ within: '7d', words: 'tide' }, '', empty)).toBe(narrowed)
    expect(said({ within: '7d' }, 'from=api', empty)).toBe(narrowed)
    expect(said({ within: '7d', levels: ['warn'] }, '', empty)).toBe(narrowed)
    expect(ErrorsPage.text(pageOf({}, '', empty))).toContain(
      '\nLook in the last 7 days: ?within=7d\n',
    )
  })

  it('leads to every other time, and says which it is about', () => {
    const page = pageOf({ within: '1h' }, 'within=1h&words=tide')

    expect(page.time).toBe('the last hour')
    expect(page.times.map(({ name, isOn }) => [name, isOn])).toContainEqual(['1h', true])
    expect(page.times[4]).toEqual({ name: '30d', isOn: false, to: '?words=tide&within=30d' })
    const [since, until] = [now - 3 * HOUR, now - HOUR]
    expect(pageOf({ since, until }).time).toBe('07:00 to 09:00')
    expect(pageOf({ since: now - 72 * HOUR }).time).toBe('23 December, 10:00 to 26 December, 10:00')
    expect(pageOf({ since: since - 72 * HOUR, until: until - 72 * HOUR }).time).toBe(
      '23 December, 07:00 to 09:00',
    )
  })

  it('has a column for each stretch of its time, which leads there', () => {
    const [first, second] = pageOf({}, 'within=24h&from=api').columns

    expect(first).toEqual({
      error: 2,
      warn: 1,
      rest: 3,
      says: '10:15: 2 errors, 1 warning, 3 others',
      to: '?from=api&since=2026-12-25T10%3A15%3A00.000Z&until=2026-12-25T10%3A30%3A00.000Z',
    })
    expect(second?.says).toBe('10:30: 0 errors, 0 warnings, 0 others')
    expect(pageOf().edges).toEqual(['10:15', '16:15', '22:15', '04:15', 'now'])
  })

  it('has errors and warnings ticked at first, and each tick turns one round', () => {
    const levels = pageOf().levels

    expect(levels.map(({ name, isOn, to }) => [name, isOn, to])).toEqual([
      ['error', true, '/mona/harbour/errors?level=warn'],
      ['warn', true, '/mona/harbour/errors?level=error'],
      ['info', false, '/mona/harbour/errors?level=error%2Cwarn%2Cinfo'],
      ['debug', false, '/mona/harbour/errors?level=error%2Cwarn%2Cdebug'],
    ])
    expect(pageOf({ levels: ['error'] }, 'level=error').levels[0]?.to).toBe('/mona/harbour/errors?')
  })

  it('ticks sources, the lasting ones apart from those that pass', () => {
    const sources = [
      { name: 'api', isLasting: true, came: 1 },
      { name: 'test-1', isLasting: false, came: 9 },
    ]
    const page = pageOf({ from: ['api'] }, 'from=api', { counted: { sources } })

    expect(page.sources).toMatchObject([
      {
        called: 'Only from',
        folds: false,
        ticks: [{ name: 'api', isOn: true, to: '/mona/harbour/errors?' }],
      },
      {
        called: '1 that comes and goes',
        folds: true,
        ticks: [{ name: 'test-1', isOn: false, to: '/mona/harbour/errors?from=api&from=test-1' }],
      },
    ])
    expect(pageOf().sources.map(({ called }) => called)).toEqual(['Only from'])
    const without = { counted: { sources: [] } }
    expect(pageOf({}, '', without).sources).toEqual([])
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
      '/mona/harbour/errors?words=tide&not-from=web&field=ship%3AAda%3A+2&not-field=part%3Amail',
    )
    expect(page.rest.map(([name]) => name)).toEqual(['from', 'not-from', 'field', 'not-field'])
  })

  it('names a time that somebody chose, which a press takes away', () => {
    const [since, until] = [now - 3 * HOUR, now - HOUR]
    const query = 'since=2026-12-26T07:00:00Z&until=2026-12-26T09:00:00Z&from=api'

    expect(pageOf({ since, until }, query).chips[0]).toEqual({
      says: '07:00 to 09:00',
      to: '/mona/harbour/errors?from=api',
    })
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

    expect(text).toContain('Errors in mona/harbour, the last 24 hours.\n\n1 fault is open.')
    expect(text).toContain(
      '- levels: error 2 (asked for), warn 1 (asked for), info 1,200, debug 0\n- sources: harbour-api 3\n',
    )
    expect(text).toContain(
      '- 7 error, came back: `no room for 3` at berths.ts:4 in moor, from api: 3 times, last 1 hour ago, first 5 hours ago',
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
    expect(ErrorsPage.text(nothingThere)).toContain('No error and no warning came in mona/harbour.')
    expect(ErrorsPage.text(nothingThere)).not.toContain('- sources')
  })
})

const at = (minutes: number) => now - minutes * 60_000

const faultOf = (number: number, first: number, last: number, times: number) => ({
  ...fault,
  number,
  first: at(first),
  last: at(last),
  times,
})

const allOf = (order: 'last' | 'most' | 'newest' = 'last') => {
  const asked = { ...nothing, order, from: ['tram-web'] }
  const sources = [{ name: 'tram-web', isLasting: true, came: 1 }]
  const tram = { ...counted, strip: counted.strip.slice(0, 1), sources, open: 2 }
  return ErrorsPage.of(
    {
      project: null,
      projects: [
        { name: 'ferry', open: null },
        { name: 'harbour', open: 1 },
        { name: 'tram', open: 2 },
      ],
      list: 'errors',
      asked,
      time: LinesTime.of(asked, now),
      query: [
        ['from', 'tram-web'],
        ['words', 'tide'],
      ],
      clock,
    },
    {
      counted: [
        { project: 'harbour', counted },
        { project: 'tram', counted: tram },
        { project: 'ferry', counted: null },
      ],
      found: [
        { project: 'harbour', found: { faults: [faultOf(1, 60, 5, 3)], many: 1, errors: 1 } },
        {
          project: 'tram',
          found: { faults: [faultOf(1, 90, 1, 3), faultOf(2, 30, 9, 8)], many: 202, errors: 2 },
        },
      ],
    },
  )
}

const rowsOf = (order?: 'last' | 'most' | 'newest') =>
  rowsIn(allOf(order)).map(({ project, number }) => `${project} ${number}`)

describe('the errors of all projects', () => {
  it('stand together in the order that is asked for', () => {
    expect(rowsOf()).toEqual(['tram 1', 'harbour 1', 'tram 2'])
    expect(rowsOf('most')).toEqual(['tram 2', 'tram 1', 'harbour 1'])
    expect(rowsOf('newest')).toEqual(['tram 2', 'harbour 1', 'tram 1'])
    expect(allOf().more).toBe('200 more faults. Look for fewer to see them.')
    expect(rowsIn(allOf())[0]?.to).toBe('/tram/errors/1?from=tram-web&words=tide')
  })

  it('are counted together, with the sources of each project by themselves', () => {
    const page = allOf()

    expect(page.whose).toBe('all projects')
    expect(page.list).toBe('/_/errors')
    expect(page.columns[0]).toMatchObject({ error: 4, warn: 2, rest: 6 })
    expect(page.levels[2]?.came).toBe(2400)
    expect(page.sources).toMatchObject([
      { called: 'tram', folds: false, ticks: [{ says: 'web', isOn: true }] },
      { called: 'harbour', folds: false, ticks: [{ says: 'api' }] },
    ])
  })

  it('lead to each project, the one with the most open faults first', () => {
    expect(allOf().scopes).toEqual([
      { says: 'All projects', open: 3, isOn: true, to: '/_/errors?words=tide' },
      { says: 'tram', open: 2, isOn: false, to: '/tram/errors?words=tide' },
      { says: 'harbour', open: 1, isOn: false, to: '/harbour/errors?words=tide' },
      { says: 'ferry', open: null, isOn: false, to: '/ferry/errors?words=tide' },
    ])
    expect(pageOf().scopes).toEqual([])
  })

  it('say which project does not answer', () => {
    expect(allOf().silent).toBe('No answer from ferry, so nothing there is counted.')
    expect(pageOf().silent).toBeNull()
    const silent = [
      { project: 'ferry', counted: null },
      { project: 'pier', counted: null },
    ]
    const notKept = [{ day: now, from: 'api', lines: 9 }]
    const over = [{ project: 'harbour', counted: { ...counted, notKept } }]
    expect(LinesAmong.counted(over, 1).notKept).toEqual([
      { project: 'harbour', day: now, from: 'api', lines: 9 },
    ])
    expect(LinesAmong.counted(silent, 1)).toEqual({
      strip: [none],
      levels: none,
      sources: [],
      notKept: [],
      open: 0,
      lastLine: null,
      oldestDay: null,
      silent: ['ferry', 'pier'],
    })
    const text = ErrorsPage.text(allOf())
    expect(text).toContain('- tram 1 error, came back')
    expect(text).toContain('- No answer from ferry, so nothing there is counted.')
    expect(text).toContain('- open faults by project: tram 2, harbour 1, ferry does not answer')
    expect(text).toContain('- tram: tram-web 1 (asked for)')
  })
})
