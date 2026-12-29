import { describe, expect, it } from 'vitest'
import type { SiteVocabulary } from './site-vocabulary.ts'
import { Teller, type InPage } from './teller.ts'

const vocabulary = {
  users: 'visitors',
  events: { page: { open: ['timetable', 'ticket'] }, ticket: { buy: [] } },
  steps: ['/', '/timetable/night', '/timetable', '/tickets/'],
  platforms: ['safari'],
  sentences: [
    { words: "can't load [file]", owner: 'project' },
    { words: 'no seat is left', owner: 'user' },
  ],
} as const satisfies SiteVocabulary

const onlyVisits = { ...vocabulary, users: 'visits' } as const

const SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Version/26.1 Mobile/15E148 Safari/604.1'

/** A page of a tram company in a tab, and all that it sent. */
const open = <const Words extends SiteVocabulary>(
  words: Words,
  {
    remembers = null,
    version = '4.8.1',
    ...page
  }: Partial<InPage> & { readonly remembers?: string | null; readonly version?: string } = {},
) => {
  const tab = { text: remembers }
  const clock = { hour: 0 }
  const at = { path: '/timetable' }
  const sent: unknown[] = []
  const turns: (() => Promise<void>)[] = []
  const timers: (() => void)[] = []

  const teller = Teller.of(words, version, {
    tab: () => ({
      before: remembers ?? '',
      write: (text) => {
        tab.text = text
      },
    }),
    isFromOutside: true,
    by: () => 'person',
    userAgent: SAFARI,
    folders: ['https://files.example/', 'https://tram.example/'],
    isFault: () => true,
    path: () => at.path,
    now: () => clock.hour * 3_600_000,
    after: (milliseconds, then) => {
      expect(milliseconds).toBe(1000)
      timers.push(then)
    },
    send: async (message) => {
      sent.push(JSON.parse(message))
    },
    inTurn: (what) => turns.push(what),
    ...page,
  })

  return {
    ...teller,
    at,
    clock,
    tab,
    sent,
    turns,
    /** A second goes by, and it is this tab's turn. */
    wait: () => {
      for (const then of timers.splice(0)) then()
      for (const what of turns.splice(0)) void what()
    },
  }
}

const nothing = { version: '4.8.1', by: 'person', runs: 0, events: [], errors: [] }
const visitor = { ...nothing, runs: 1, visitor: true }

/** What is sent of one error on a page further on. */
const tellsOf = (thrown: unknown, path = '/timetable') => {
  const { error, wait, sent, at } = open(onlyVisits, { isFromOutside: false })
  at.path = path
  error(thrown)
  wait()
  return sent
}

/** Whether an error that nothing caught is told. */
const isTold = (thrown: unknown, file: string | null) => {
  const { uncaught, wait, sent } = open(onlyVisits, { isFromOutside: false })
  uncaught(thrown, file)
  wait()
  return sent.length === 1
}
const stacked = (stack: string) => Object.assign(new Error('unknown'), { stack })

/** An unknown error in this line of the packed code, and the spot that it tells. */
const thrownAt = (line: number) =>
  stacked(`unknown\n    at t (https://tram.example/main.js:${line}:1)`)

const spot = (line: number) => [`main.js:${line}:1`]

/** All that was promised is there. */
const settled = () => new Promise((resolve) => setTimeout(resolve))

describe('known sentences that are loaded at the first error', () => {
  const late = [{ words: 'no tram at [stop]', owner: 'project' }] as const
  it('are asked for once, and an error waits for them with the page on which it came', async () => {
    let asked = 0
    const { error, event, wait, sent, at } = open(onlyVisits, {
      isFromOutside: false,
      moreSentences: async () => {
        asked += 1
        return late
      },
    })
    event('ticket', 'buy')
    expect(asked).toBe(0)

    error(new Error('no tram at Harbour Street'))
    error(new Error("can't load ada.png"))
    at.path = '/tickets/7'
    await settled()
    wait()

    expect(asked).toBe(1)
    expect(sent).toMatchObject([
      {
        events: [['ticket', 'buy']],
        errors: [
          { step: '/timetable', words: 'no tram at [stop]' },
          { step: '/timetable', words: "can't load [file]" },
        ],
      },
    ])
  })

  it('are done without when they cannot be loaded', async () => {
    const { error, wait, sent } = open(onlyVisits, {
      isFromOutside: false,
      moreSentences: () => Promise.reject(new Error('404')),
    })
    error(new Error("can't load ada.png"))
    await settled()
    wait()

    expect(sent).toMatchObject([{ errors: [{ words: "can't load [file]" }] }])
  })
})

describe('who did it', () => {
  it('is asked as each message is sent, for that may turn out in the middle of a visit', () => {
    const who: { by: 'person' | 'test' } = { by: 'person' }
    const { event, wait, sent } = open(onlyVisits, { by: () => who.by })
    wait()
    event('ticket', 'buy')
    who.by = 'test'
    wait()

    expect(sent).toMatchObject([{ by: 'person' }, { by: 'test' }])
  })
})

describe('a visit', () => {
  it('is told a second after the page opened, with what happened in it', () => {
    const { event, wait, sent } = open(vocabulary)
    event('page', 'open', 'timetable')
    event('ticket', 'buy')
    expect(sent).toEqual([])

    wait()
    const events = [
      ['page', 'open', 'timetable'],
      ['ticket', 'buy'],
    ]
    expect(sent).toEqual([{ ...visitor, events }])
  })

  it('waits for its turn, so that tabs that open together are one visitor, and nothing else does', () => {
    const waits: (() => Promise<void>)[] = []
    const { event, wait, sent } = open(vocabulary, { inTurn: (what) => waits.push(what) })
    wait()
    expect(sent).toEqual([])

    for (const what of waits.splice(0)) void what()
    expect(sent).toEqual([visitor])

    event('ticket', 'buy')
    wait()
    expect([sent.length, waits]).toEqual([2, []])
  })

  it('goes on in the pages after it, which tell only what is new', () => {
    const first = open(vocabulary)
    first.event('page', 'open', 'timetable')
    const second = open(vocabulary, { remembers: first.tab.text, isFromOutside: false })
    second.event('page', 'open', 'timetable')
    second.event('page', 'open', 'ticket')
    second.wait()

    expect(second.sent).toEqual([{ ...nothing, events: [['page', 'open', 'ticket']] }])
  })

  it('of a browser that may not remember is of no visitor', () => {
    const { wait, sent } = open(vocabulary, { tab: () => null })
    wait()

    expect(sent).toEqual([{ ...nothing, runs: 1 }])
  })

  it('that a program makes is told as a test', () => {
    const { wait, sent } = open(vocabulary, { by: () => 'test' })
    wait()

    expect(sent).toEqual([{ ...visitor, by: 'test' }])
  })
})

describe('a tab that stays open', () => {
  const site = {
    ...vocabulary,
    events: { ...vocabulary.events, visit: { page: ['/timetable'] } },
  } as const
  const page = ['visit', 'page', '/timetable']
  const events = [page, ['ticket', 'buy']]

  it('begins another visit on another day, with the first thing that happens in it', () => {
    const { event, error, wait, sent, clock, tab } = open(site)
    clock.hour = 23
    event('ticket', 'buy')
    error('no seat is left')
    wait()
    clock.hour = 24
    wait()
    expect(sent).toMatchObject([{ ...visitor, events, errors: [{}] }])

    event('ticket', 'buy')
    error('no seat is left')
    wait()
    expect(sent.slice(1)).toMatchObject([{ ...visitor, events, errors: [{}] }])

    const next = open(site, { remembers: tab.text, now: () => 47 * 3_600_000 })
    next.event('ticket', 'buy')
    next.wait()
    expect(next.sent).toEqual([])
  })

  it('begins one on another day with an unknown error, which knows of none before it', () => {
    const { error, wait, sent, clock } = open(site)
    error(thrownAt(1))
    wait()
    clock.hour = 24
    error(thrownAt(1))
    wait()

    expect(sent[1]).toMatchObject({ runs: 1, errors: [{ at: spot(1), earlier: [] }] })
  })

  it('begins one on another day when somebody comes back to it', () => {
    const { seen, wait, sent, clock } = open(site)
    wait()
    seen()
    wait()
    expect(sent).toHaveLength(1)

    clock.hour = 24
    seen()
    wait()
    expect(sent[1]).toEqual({ ...visitor, events: [page] })
  })

  it('begins one with another version, of which nothing was told yet', () => {
    const { error, wait, tab } = open(site)
    error('no seat is left')
    wait()
    const next = open(site, { remembers: tab.text, version: '4.8.2' })
    next.error('no seat is left')
    next.wait()

    expect(next.sent).toMatchObject([
      { ...visitor, version: '4.8.2', events: [page], errors: [{ words: 'no seat is left' }] },
    ])
  })
})

describe('where visits alone are counted', () => {
  it('begins another one on another day in a page that stays', () => {
    const { event, wait, sent, clock } = open(onlyVisits, { isFromOutside: false })
    event('ticket', 'buy')
    wait()
    clock.hour = 24
    event('ticket', 'buy')
    wait()

    const told = { ...nothing, events: [['ticket', 'buy']] }
    expect(sent).toEqual([told, { ...told, runs: 1 }])
  })

  it('begins at a page that is opened from outside, and nothing is remembered', () => {
    const { event, wait, sent, tab, turns } = open(onlyVisits)
    event('ticket', 'buy')
    event('ticket', 'buy')
    wait()

    expect(sent).toEqual([{ ...nothing, runs: 1, events: [['ticket', 'buy']] }])
    expect([tab.text, turns]).toEqual([null, []])
  })

  it('tells nothing of a page further on until something happens there', () => {
    const { event, wait, sent } = open(onlyVisits, { isFromOutside: false })
    wait()
    expect(sent).toEqual([])

    event('ticket', 'buy')
    wait()
    expect(sent).toEqual([{ ...nothing, events: [['ticket', 'buy']] }])
  })
})

describe('what is told', () => {
  it('has only words of the vocabulary, or the site is not built', () => {
    const { event } = open(vocabulary)

    // @ts-expect-error -- there is no such type of it
    event('page', 'open', 'holiday')
    // @ts-expect-error -- it has no types
    event('ticket', 'buy', 'ticket')
    expect(vocabulary.events.page.open).not.toContain('holiday')
  })

  it('goes in messages of at most 100 events and errors', () => {
    const types = Array.from({ length: 250 }, (_, nth) => `ticket${nth}`)
    const many = { ...onlyVisits, events: { ticket: { buy: types } } }
    const { event, error, wait, sent } = open(many)
    error('unknown')
    for (const type of types) event('ticket', 'buy', type)
    wait()

    expect(sent).toMatchObject([
      { runs: 1, errors: [{}], events: { length: 99 } },
      { runs: 0, errors: [], events: { length: 100 } },
      { runs: 0, errors: [], events: { length: 51 } },
    ])
  })

  it('is sent at once when the page is left, and not again after that', () => {
    const { leave, wait, sent, turns } = open(vocabulary)
    leave()
    expect([sent, turns]).toEqual([[visitor], []])

    leave()
    wait()
    expect(sent).toHaveLength(1)
  })
})

describe('an error', () => {
  it('is told by the known sentence in it, and never by the word of a user', () => {
    expect(tellsOf(new Error("can't load holiday.png"))).toMatchObject([
      {
        errors: [{ step: '/timetable', words: "can't load [file]", on: { safari: '26.1' } }],
      },
    ])
  })

  it.each([
    [new Error('of holiday.png')],
    ['of holiday.png'],
    [undefined],
    [Object.create(null) as unknown],
  ])('without one is unknown', (thrown) => {
    const errors = [{ step: '/timetable', on: { safari: '26.1' }, earlier: [] }]
    expect(tellsOf(thrown)).toEqual([{ ...nothing, errors }])
  })

  it('tells where in the scripts of the site it arose', () => {
    const stack = `Error: unknown\n    at t (https://tram.example/main.js:1:20480)`
    const at = ['main.js:1:20480']

    expect(tellsOf(stacked(stack))).toMatchObject([{ errors: [{ at }] }])
  })

  it.each([
    ['/', '/'],
    ['/about/harbour', '/'],
    ['/timetable/', '/timetable'],
    ['/timetable/night/5', '/timetable/night'],
    ['/timetables', '/'],
    ['/tickets', '/'],
    ['/tickets/holiday', '/tickets/'],
  ])('at %s has the step %s', (path, step) => {
    expect(tellsOf('unknown', path)).toMatchObject([{ errors: [{ step }] }])
  })

  it.each(['curl/8.17.0', 'Mozilla/5.0 (X11) Gecko/20100101 Firefox/146.0'])(
    'ran on nothing that the vocabulary knows: %s',
    (userAgent) => {
      const { error, wait, sent } = open(onlyVisits, { userAgent })
      error('unknown')
      wait()

      expect(sent).toMatchObject([{ errors: [{ on: {} }] }])
    },
  )

  it('is told once in a visit for each page and each sentence', () => {
    const { error, wait, sent, at } = open(onlyVisits, { isFromOutside: false })
    for (const thrown of ['unknown', 'other', 'no seat is left', 'no seat is left']) error(thrown)
    at.path = '/'
    error('unknown')
    wait()

    expect(sent).toMatchObject([
      { errors: [{ step: '/timetable' }, { words: 'no seat is left' }, { step: '/' }] },
    ])
    expect(JSON.stringify(sent).match(/earlier/g)).toHaveLength(2)
  })

  it('is told again in a visit when it is unknown and arose elsewhere, up to five in a step', () => {
    const { error, wait, sent, at, tab } = open(vocabulary)
    for (const line of [1, 1, 2]) error(thrownAt(line))
    error('no stack')
    wait()
    const next = open(vocabulary, { remembers: tab.text })
    for (const line of [2, 3, 4, 5, 6]) next.error(thrownAt(line))
    next.at.path = '/'
    next.error(thrownAt(1))
    next.wait()

    const step = '/timetable'
    expect(sent).toMatchObject([
      {
        errors: [
          { step, at: spot(1), earlier: [] },
          { step, at: spot(2), earlier: [spot(1)] },
          { step, earlier: [spot(1), spot(2)] },
        ],
      },
    ])
    expect(at.path).toBe(step)
    expect(next.sent).toMatchObject([
      {
        errors: [
          { step, at: spot(3), earlier: [spot(1), spot(2), []] },
          { step, at: spot(4), earlier: [spot(1), spot(2), [], spot(3)] },
          { step: '/', at: spot(1), earlier: [] },
        ],
      },
    ])
  })

  it('needs neither platforms nor sentences in the vocabulary', () => {
    const { users, events, steps } = onlyVisits
    const { error, wait, sent } = open({ users, events, steps })
    error('no seat is left')
    wait()

    expect(sent).toMatchObject([{ errors: [{ step: '/timetable', on: {} }] }])
  })
})

describe('an error that nothing caught', () => {
  it.each([
    [new Error('unknown'), 'https://tram.example/main.js'],
    [new Error('unknown'), null],
    ['a text', null],
    [stacked('at https://tram.example/main.js:1:1'), null],
  ])('is told when it is of the site itself: %s in %s', (thrown, file) => {
    expect(isTold(thrown, file)).toBe(true)
  })

  it.each([
    [new Error('unknown'), 'https://elsewhere.example/main.js'],
    [new Error('unknown'), 'https://tram.example.elsewhere.example/main.js'],
    ['Script error.', ''],
    [stacked('at chrome-extension://abc/main.js:1:1'), null],
    [stacked('f@moz-extension://abc/main.js:1:1'), 'https://tram.example/main.js'],
    [
      'ResizeObserver loop completed with undelivered notifications.',
      'https://tram.example/timetable',
    ],
  ])('is not told when it is not: %s in %s', (thrown, file) => {
    expect(isTold(thrown, file)).toBe(false)
  })

  it('is not told when the site says that it is no fault, unless the site hands it over', () => {
    const { uncaught, error, wait, sent } = open(onlyVisits, {
      isFromOutside: false,
      isFault: (thrown) => thrown !== 'the tram is late',
    })
    uncaught('the tram is late', null)
    wait()
    expect(sent).toEqual([])

    error('the tram is late')
    wait()
    expect(sent).toHaveLength(1)
  })

  it('tells the file that the site says', () => {
    const { uncaught, wait, sent } = open(onlyVisits, {
      isFromOutside: false,
      fileOf: () => 'parts/map.js',
    })
    uncaught(thrownAt(7), null)
    wait()

    expect(sent).toMatchObject([{ errors: [{ at: ['parts/map.js:7:1'] }] }])
  })
})

// docs/specs/009-sending/site.md, "What needs no words"
describe('the pages of a visit', () => {
  const visit = { part: ['/', '/orders'], page: ['/', '/orders/[order]'] }
  const site = { ...vocabulary, events: { visit } } as const

  it('are told by themselves, once each, and never by the path of a visitor', () => {
    const { at, seen, wait, sent } = open(site)
    at.path = '/orders/of-ada'
    seen()
    at.path = '/orders/of-ben'
    seen()
    wait()

    expect(sent).toEqual([
      {
        ...visitor,
        events: [
          ['visit', 'part', '/'],
          ['visit', 'part', '/orders'],
          ['visit', 'page', '/orders/[order]'],
        ],
      },
    ])
  })

  it('are told as their part alone when they are not in the vocabulary', () => {
    const { at, seen, sent, wait } = open(site)
    wait()
    at.path = '/orders'
    seen()
    wait()

    expect(sent[1]).toEqual({ ...nothing, events: [['visit', 'part', '/orders']] })
  })
})

// docs/specs/009-sending/site.md, "An error"
describe('the page of an error', () => {
  const pages = ['/timetable', '/timetable/[line]', '/tickets']
  const words = { ...onlyVisits, events: { visit: { page: pages } } } as const
  const sentFrom = (paths: readonly string[]) => {
    const { error, wait, sent, at } = open(words, { isFromOutside: false })
    wait()
    sent.splice(0)
    for (const path of paths) {
      at.path = path
      error('unknown')
    }
    wait()
    return sent
  }

  it('is told as it is listed, beside its step', () => {
    const sent = sentFrom(['/timetable/anna'])

    expect(sent).toMatchObject([{ errors: [{ step: '/timetable', page: '/timetable/[line]' }] }])
    expect(JSON.stringify(sent)).not.toContain('anna')
  })

  it('is the first one of a step, for the same error is told once there', () => {
    expect(sentFrom(['/timetable', '/timetable/7', '/tickets'])).toMatchObject([
      { errors: [{ page: '/timetable' }, { page: '/tickets' }] },
    ])
  })

  it('is left out when it is not listed', () => {
    const sent = sentFrom(['/timetable/7/anna'])

    expect(sent).toMatchObject([{ errors: [{ step: '/timetable' }] }])
    expect(JSON.stringify(sent)).not.toContain('page')
  })
})
