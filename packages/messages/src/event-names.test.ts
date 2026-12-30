import { describe, expect, it } from 'vitest'
import { EventNames } from './event-names.ts'

const list = { ticket: { buy: ['day', 'month'], 'give back': [] }, page: { open: [] } }

const sold = {
  events: [['ticket', 'buy']],
  name: 'Tickets sold',
  means: 'Somebody bought a ticket.',
  more: 'good',
}
const each = {
  events: [['ticket', 'buy']],
  name: 'Tickets for a [type]',
  means: 'Somebody bought a ticket for a [type].',
}
const back = {
  events: [['ticket', 'give back']],
  name: 'Tickets given back',
  means: 'Somebody gave a ticket back.',
  more: 'bad',
}
const tickets = {
  name: 'Tickets',
  means: 'What people buy.',
  holds: ['Tickets sold', 'Tickets given back'],
  total: ['Tickets sold'],
}

const read = (names: unknown, groups?: unknown, timings?: unknown) =>
  EventNames.read(JSON.stringify({ names, groups, timings }), list)

// docs/specs/006-counting/names.md
describe('what the makers call the events of a project', () => {
  it('says of a group what its number counts, for one and for more', () => {
    const words = ['ticket', 'tickets']
    expect(read([sold, each, back], [{ ...tickets, called: words }])).toHaveProperty(
      'read.groups.0.called',
      words,
    )
    expect(read([sold, each, back], [{ ...tickets, called: ['ticket'] }])).toHaveProperty('refused')
  })

  it('is read with its groups, or without any', () => {
    expect(read([sold, each, back], [tickets])).toEqual({
      read: { names: [sold, each, back], groups: [tickets] },
    })
    expect(read([sold])).toEqual({ read: { names: [sold], groups: [] } })
  })

  it.each([
    [[{ ...sold, events: [] }], 'names.0.events has to hold something'],
    [[{ ...sold, events: [['ticket']] }], 'names.0.events.0 has to be two or three words'],
    [[{ ...sold, events: ['ticket'] }], 'names.0.events.0 has to be two or three words'],
    [[{ ...sold, events: [['ticket', '']] }], 'names.0.events.0 has to be two or three words'],
    [[{ ...sold, events: [['ticket', 7]] }], 'names.0.events.0 has to be two or three words'],
    [
      [{ ...sold, events: [['ticket', 'x'.repeat(201)]] }],
      'names.0.events.0 has to be two or three words',
    ],
    [[{ ...sold, more: 'fine' }], 'names.0.more has to be good or bad'],
    [[{ ...sold, means: 'x'.repeat(401) }], 'names.0.means has to be 1 to 400 characters'],
    [[{ ...sold, colour: 'red' }], 'names.0 has an unknown field: colour'],
  ])('is refused where it is not what it has to be', (names, why) => {
    expect(read(names)).toEqual({ refused: why })
  })

  it.each([
    [['ticket', 'sell'], 'ticket, sell'],
    [['tickets', 'buy'], 'tickets, buy'],
    [['ticket', 'buy', 'year'], 'ticket, buy, year'],
    [['page', 'open', 'home'], 'page, open, home'],
  ])('is refused for an event that the project does not have: %j', (event, words) => {
    expect(read([sold, { ...back, events: [['page', 'open'], event] }])).toEqual({
      refused: `names.1: ${words} is no event of the vocabulary`,
    })
  })

  it('is refused with a blank that nothing fills', () => {
    expect(read([{ ...each, events: [['page', 'open']] }])).toEqual({
      refused: 'names.0: page, open has no type for [type]',
    })
    expect(read([{ ...sold, means: each.means }])).toEqual({
      refused: 'names.0: its name has no [type], as means has',
    })
  })

  it('is refused where two are called the same', () => {
    expect(read([sold, { ...back, name: 'Tickets sold' }])).toEqual({
      refused: 'two are called Tickets sold',
    })
    expect(read([sold, back], [tickets, tickets])).toEqual({ refused: 'two are called Tickets' })
  })

  it('is refused where it lasts as long as a timing that is not there', () => {
    expect(read([sold, { ...back, lasts: 'A sale' }])).toEqual({
      refused: 'names.1: there is no timing A sale',
    })
  })

  it('says how each of them ended by other names, which have to be there', () => {
    expect(read([sold, { ...back, ends: ['Tickets sold'] }])).toHaveProperty('read.names.1.ends', [
      'Tickets sold',
    ])
    expect(read([sold, { ...back, ends: ['Tickets sold', 'Tickets kept'] }])).toEqual({
      refused: 'names.1: there is no name Tickets kept',
    })
  })

  it('says what became of them by another name, which has to be there', () => {
    const became = { name: 'Tickets sold', says: 'bought another one' }

    expect(read([sold, { ...back, became }])).toHaveProperty('read.names.1.became', became)
    expect(read([sold, { ...back, became: { ...became, name: 'Tickets kept' } }])).toEqual({
      refused: 'names.1: there is no name Tickets kept',
    })
    expect(
      read([sold, { ...back, became: { ...became, says: 'Bought another.' } }]),
    ).toHaveProperty('refused')

    const others = { ...became, others: 'went home' }
    expect(read([sold, { ...back, became: others }])).toHaveProperty('read.names.1.became', others)
  })

  it('is refused with a group of names that are not there', () => {
    expect(read([sold], [tickets])).toEqual({
      refused: 'groups.0: there is no name Tickets given back',
    })
    expect(read([sold, back], [{ ...tickets, holds: ['Tickets given back'] }])).toEqual({
      refused: 'groups.0: its total has Tickets sold, which it does not hold',
    })
    expect(read([sold, back], [{ ...tickets, total: undefined }])).toHaveProperty('read')
  })
})

const without = (...names: readonly unknown[]) => {
  const reading = read(names)
  return 'read' in reading ? EventNames.without(reading.read, list) : reading
}

describe('the events without a name', () => {
  it('are those for which none stands, alone or with others', () => {
    expect(without(sold, back)).toEqual([['page', 'open']])
    expect(without({ ...sold, events: [['ticket', 'buy', 'day']] })).toEqual([
      ['ticket', 'buy', 'month'],
      ['ticket', 'give back'],
      ['page', 'open'],
    ])
  })
})

// docs/specs/006-counting/names.md, "A timing"
describe('the timings of a project', () => {
  const day = { events: [['ticket', 'buy', 'day']], upTo: 500 }
  const month = { events: [['ticket', 'buy', 'month']] }
  const buying = {
    name: 'Buying a ticket',
    means: 'From the press until it is there.',
    unit: 'ms',
    ranges: [day, month],
    good: 500,
    poor: 4000,
  }

  it('are read with the names, and leave out what they do not say', () => {
    const plain = { name: 'A jump', means: 'How far a page jumped.', ranges: [day] }

    expect(read([], [], [buying, plain])).toEqual({
      read: { names: [], groups: [], timings: [buying, plain] },
    })
    expect(read([], [{ ...tickets, holds: ['Tickets sold'], inOrder: 1 }])).toEqual({
      refused: 'groups.0.inOrder has to be true or false',
    })
  })

  it.each([
    [{ ranges: [] }, 'timings.0.ranges has to hold something'],
    [{ ranges: [{ ...day, upTo: 0 }] }, 'timings.0.ranges.0.upTo has to be a number above 0'],
    [{ unit: 's' }, 'timings.0.unit has to be ms'],
    [{ good: '1' }, 'timings.0.good has to be a number above 0'],
    [
      { ranges: [{ ...day, events: [['ticket', 'buy']] }] },
      'timings.0: ticket, buy is no event of the vocabulary',
    ],
    [
      { ranges: [day, { ...month, events: day.events }] },
      'timings.0: ticket, buy, day is in two of its ranges',
    ],
    [
      { ranges: [day, { ...month, upTo: 500 }] },
      'timings.0: its ranges have to grow, and only the last may have no upTo',
    ],
    [
      { ranges: [month, day] },
      'timings.0: its ranges have to grow, and only the last may have no upTo',
    ],
    [{ poor: 400 }, 'timings.0: it is poor before it is no longer good'],
  ])('are refused where nobody could tell anything from them', (wrong, why) => {
    expect(read([], [], [{ ...buying, ...wrong }])).toEqual({ refused: why })
  })

  it('are not called as a group is, for each has a page by its name', () => {
    expect(read([sold, back], [tickets], [{ ...buying, name: 'Tickets' }])).toEqual({
      refused: 'two are called Tickets',
    })
  })

  it('name the events of their ranges', () => {
    const reading = read([], [], [buying])
    const names = 'read' in reading ? reading.read : { names: [], groups: [] }

    expect(EventNames.without(names, list)).toEqual([
      ['ticket', 'give back'],
      ['page', 'open'],
    ])
  })
})

const readAt = (changesAt: unknown) => EventNames.read(JSON.stringify({ names: [], changesAt }), {})

describe('where the makers show what changed', () => {
  it('is an address with two versions in it', () => {
    const changesAt = 'https://code.example/tram/compare/v{from}...v{to}'

    expect(readAt(changesAt)).toEqual({ read: { names: [], groups: [], changesAt } })
  })

  it.each([
    'http://code.example/{from}...{to}',
    'javascript:alert("{from}{to}")',
    'https://code.example/compare/{from}',
    'https://code.example/compare/{to}',
    'https://{from}/{to}',
    'https://code.example/{from} {to}',
    `https://code.example/{from}...{to}${'o'.repeat(400)}`,
    7,
  ])('is not %s', (wrong) => {
    expect(readAt(wrong)).toHaveProperty(
      'refused',
      expect.stringMatching(/^changesAt has to be an https address with \{from\} and \{to\}/),
    )
  })
})

const readSteps = (...steps: readonly unknown[]) =>
  EventNames.read(JSON.stringify({ names: [], steps }), {}, ['/object/Quay', '/fares'])

describe('the names of steps', () => {
  const quay = { steps: ['/object/Quay'], name: 'the hall where people wait' }

  it('may say what somebody cannot do there, as a part of a sentence', () => {
    const harm = 'could not see when their tram goes'

    expect(readSteps({ ...quay, harm })).toMatchObject({ read: { steps: [{ harm }] } })
    for (const wrong of [
      '',
      'People saw nothing',
      'saw nothing.',
      'saw\nnothing',
      `s${'o'.repeat(120)}`,
    ])
      expect(readSteps({ ...quay, harm: wrong })).toHaveProperty(
        'refused',
        expect.stringMatching(/^steps\.0\.harm has to go on after "Somebody", as in "could/),
      )
  })

  it('may say that their errors come in no run', () => {
    expect(readSteps({ ...quay, outsideRuns: true })).toMatchObject({
      read: { steps: [{ outsideRuns: true }] },
    })
    expect(readSteps({ ...quay, outsideRuns: 'yes' })).toHaveProperty(
      'refused',
      'steps.0.outsideRuns has to be true',
    )
  })

  it('are read beside those of events', () => {
    expect(readSteps(quay)).toEqual({ read: { names: [], groups: [], steps: [quay] } })
  })

  it('are refused for a step that nobody knows, and for one that has two', () => {
    expect(readSteps({ steps: ['/gone'], name: 'x' })).toEqual({
      refused: 'steps.0: /gone is no step of the vocabulary',
    })
    expect(readSteps({ steps: ['/fares'], name: 'x' }, quay, quay)).toEqual({
      refused: 'steps.1: /object/Quay has two names',
    })
  })
})
