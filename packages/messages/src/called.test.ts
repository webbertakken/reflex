import { ByEvent } from '@reflex/counting'
import { describe, expect, it } from 'vitest'
import { Called } from './called.ts'
import type { EventNames, NameOfEvents } from './event-names.ts'

const buy = (type: string) => ['ticket', 'buy', type] as const
const back = ['ticket', 'give back'] as const

const name = (called: string, events: NameOfEvents['events'], more?: 'good' | 'bad') => ({
  events,
  name: called,
  means: `${called}, says a sentence.`,
  ...(more && { more }),
})
const sold = name('Tickets sold', [['ticket', 'buy']], 'good')
const each = name('Tickets for a [type]', [['ticket', 'buy']])
const given = name('Tickets given back', [back], 'bad')

const calledBy = (names: EventNames['names'], groups: EventNames['groups'] = []) =>
  Called.by({ names, groups })

// docs/specs/006-counting/names.md, "A name"
describe('what an event is called by itself', () => {
  it('is worked out once for the same names, which several parts of a page ask for', () => {
    const names = { names: [sold], groups: [] }

    expect(Called.by(names)).toBe(Called.by(names))
    expect(Called.by({ ...names })).not.toBe(Called.by(names))
  })

  it('is the name that stands for it alone', () => {
    expect(calledBy([sold, each, given]).event(back)).toEqual({
      name: 'Tickets given back',
      means: 'Tickets given back, says a sentence.',
      more: 'bad',
    })
    expect(
      calledBy([each, name('Day tickets', [buy('day')], 'good')]).event(buy('day')),
    ).toMatchObject({ name: 'Day tickets', more: 'good' })
  })

  it('is else the one with a blank for its type', () => {
    expect(calledBy([each]).event(buy('month'))).toEqual({
      name: 'Tickets for a month',
      means: 'Tickets for a month, says a sentence.',
      more: null,
    })
  })

  it('is else its own words, as for one that has several events or all types', () => {
    const both = name('Tickets', [back, buy('day')])

    expect(calledBy([]).event(back)).toEqual({ name: 'ticket give back', means: null, more: null })
    expect(calledBy([sold, both]).event(buy('day'))).toMatchObject({ name: 'ticket buy day' })
  })
})

// docs/specs/004-interface-design/pages.md, "The page of what happens"
describe('whether more of an event is good', () => {
  it('is said by a name that it shares, as long as all of those agree', () => {
    const dear = name('Money', [buy('month'), back], 'bad')

    expect(calledBy([sold, each]).event(buy('day'))).toMatchObject({ more: 'good' })
    expect(calledBy([sold, dear]).event(buy('day'))).toMatchObject({ more: 'good' })
    expect(calledBy([sold, dear]).event(buy('month'))).toMatchObject({ more: null })
  })
})

// docs/specs/006-counting/names.md, "A group"
describe('a group', () => {
  const all = [buy('day'), buy('month'), back]
  const group = { name: 'Tickets', means: 'What people buy.', holds: [sold.name, given.name] }

  it('has its names, each with its events, and its total', () => {
    expect(calledBy([sold, given], [{ ...group, total: [sold.name] }]).groups(all)).toEqual([
      {
        name: 'Tickets',
        means: 'What people buy.',
        holds: [
          { name: 'Tickets sold', more: 'good', events: [buy('day'), buy('month')] },
          { name: 'Tickets given back', more: 'bad', events: [back] },
        ],
        total: [buy('day'), buy('month')],
        counts: ['Tickets sold'],
        inOrder: false,
        isSeen: false,
        called: null,
      },
    ])
  })

  it('counts each event once when nobody says what its total is', () => {
    const [first] = calledBy([sold, each], [{ ...group, holds: [sold.name, each.name] }]).groups(
      all,
    )

    expect(first).toMatchObject({ total: [buy('day'), buy('month')], counts: null })
    expect(first?.holds.map((one) => [one.name, one.events.length])).toEqual([
      ['Tickets sold', 2],
      ['Tickets for a day', 1],
      ['Tickets for a month', 1],
    ])
  })

  it('is one for the pages that visits saw, and one for the parts, where nobody named any', () => {
    const [page, part, began, bare] = [
      ['visit', 'page', '/docks'],
      ['visit', 'part', '/docks'],
      ['visit', 'began', 'late'],
      ['visit', 'page'],
    ] as const

    expect(
      calledBy([], [])
        .groups([part, began, page, bare])
        .map((one) => [one.name, one.total]),
    ).toEqual([
      ['Pages opened', [page]],
      ['Parts of the site', [part]],
      ['visit', [began, bare]],
    ])
    const named = { name: 'Late', means: 'How many?', holds: ['Came late'] }
    const late = { events: [began], name: 'Came late', means: 'It was late.' }
    const beside = calledBy([late], [named]).groups([part, began, page])
    expect(beside.map((one) => [one.name, one.isSeen])).toEqual([
      ['Late', false],
      ['Pages opened', true],
      ['Parts of the site', true],
    ])
  })

  it('is one for what is in no group, which comes last', () => {
    const groups = calledBy([given], [{ ...group, holds: [given.name] }]).groups(all)

    expect(groups.map((one) => one.name)).toEqual(['Tickets', 'Everything else'])
    expect(groups[1]).toEqual({
      name: 'Everything else',
      means: null,
      holds: [
        { name: 'ticket buy day', more: null, events: [buy('day')] },
        { name: 'ticket buy month', more: null, events: [buy('month')] },
      ],
      total: [buy('day'), buy('month')],
      counts: null,
      inOrder: false,
      isSeen: false,
      called: null,
    })
  })

  it('is a category when there are no groups', () => {
    const groups = calledBy([given]).groups([...all, ['gate', 'open']])

    expect(groups.map((one) => [one.name, one.holds.map((held) => held.name)])).toEqual([
      ['ticket', ['ticket buy day', 'ticket buy month', 'Tickets given back']],
      ['gate', ['gate open']],
    ])
  })

  it('is there while nothing of it happened, for its makers named it', () => {
    expect(calledBy([sold, given], [group]).groups([])).toMatchObject([
      { name: 'Tickets', holds: [], total: [] },
    ])
    expect(calledBy([sold, given], [group]).groups([back])[0]?.holds).toHaveLength(1)
  })

  it('is made alone for whoever needs one of them, and is the same as among all', () => {
    const other = { name: 'Lost', means: 'What people lose.', holds: [given.name], inOrder: true }
    const called = calledBy([sold, given], [group, other])
    const found = ByEvent.of(all, (one) => [one])
    const onlyBack = {
      ...found,
      within: (event: NameOfEvents['events'][number]) => {
        if (event !== back) throw new Error('it looked for the events of another group')
        return found.within(event)
      },
    }

    expect(called.firstGroup(({ name: its }) => its === 'Tickets', found)).toEqual(
      called.groups(all)[0],
    )
    expect(called.firstGroup(({ inOrder }) => inOrder === true, onlyBack)).toEqual(
      called.groups(all)[1],
    )
    expect(called.firstGroup(({ name: its }) => its === 'Found', found)).toBeUndefined()
  })
})

describe('what became of an event', () => {
  it('is told by the events of another name, where the makers say so', () => {
    const became = { name: sold.name, says: 'bought another one' }
    const called = calledBy([sold, { ...given, became }])

    expect(called.after(sold.name)).toBeNull()
    expect(called.after('Tickets lost')).toBeNull()
    expect(called.after(given.name)?.says).toBe('bought another one')
    expect(called.after(given.name)?.others).toBeNull()
    expect(called.after(given.name)?.isIt(buy('day'))).toBe(true)
    expect(called.after(given.name)?.isIt(back)).toBe(false)
    expect(called.after(given.name)?.among(ByEvent.of([back, buy('day')], (one) => [one]))).toEqual(
      [buy('day')],
    )

    const others = { ...became, others: 'went home' }
    expect(calledBy([sold, { ...given, became: others }]).after(given.name)?.others).toBe(
      'went home',
    )
  })
})

describe('a group whose names are steps', () => {
  const steps = {
    name: 'A ticket',
    means: 'How far people get.',
    holds: [given.name, sold.name],
    inOrder: true,
  }

  it('has all of them in their order, those that nobody came to as well', () => {
    const [group] = calledBy([sold, given], [steps]).groups([buy('day')])

    expect(group).toMatchObject({
      inOrder: true,
      holds: [
        { name: 'Tickets given back', more: 'bad', events: [] },
        { name: 'Tickets sold', more: 'good', events: [buy('day')] },
      ],
      total: [buy('day')],
    })
    const plain = name('Tickets lost', [['ticket', 'lose']])
    const [other] = calledBy([sold, plain], [{ ...steps, holds: [plain.name, sold.name] }]).groups([
      buy('day'),
    ])
    expect(other?.holds[0]).toEqual({ name: 'Tickets lost', more: null, events: [] })
  })

  it('has them when nobody came to any', () => {
    expect(calledBy([sold, given], [steps]).groups([['page', 'open']])).toMatchObject([
      { name: 'A ticket', holds: [{ events: [] }, { events: [] }], total: [] },
      { name: 'Everything else' },
    ])
  })
})

describe('the ranges of a timing', () => {
  const timings = [
    { name: 'Buying', means: 'Until it is there.', ranges: [{ events: [buy('day')], upTo: 5 }] },
  ]

  it('are in no group by themselves, and say so', () => {
    const called = Called.by({ names: [sold], groups: [], timings })

    expect(called.isOfTiming(['ticket', 'buy', 'day'])).toBe(true)
    expect(called.isOfTiming(back)).toBe(false)
    expect(called.groups([buy('day'), back])).toMatchObject([{ holds: [{ events: [back] }] }])
    const grouped = Called.by({
      names: [given],
      groups: [{ name: 'Back', means: 'What came back.', holds: [given.name] }],
      timings,
    })
    expect(grouped.groups([buy('day'), back]).map((group) => group.name)).toEqual(['Back'])
  })
})
