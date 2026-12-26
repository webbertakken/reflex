import { describe, expect, it } from 'vitest'
import { ProductEvent, type EventList, type EventOf } from './product-event.ts'

const list = {
  Page: { Opened: ['Home', 'Article'] },
  Video: { Played: ['Short', 'Long'], Paused: [] },
} as const satisfies EventList

const isOurs = ProductEvent.among(list)

describe('ProductEvent.all', () => {
  it('names every event of a list', () => {
    expect(ProductEvent.all(list)).toEqual([
      ['Page', 'Opened', 'Home'],
      ['Page', 'Opened', 'Article'],
      ['Video', 'Played', 'Short'],
      ['Video', 'Played', 'Long'],
      ['Video', 'Paused'],
    ])
  })
})

describe('ProductEvent.among', () => {
  it('takes every event of the list', () => {
    expect(ProductEvent.all(list).filter((event) => !isOurs(event))).toEqual([])
  })

  // places.md, "The same everywhere"
  it.each([
    ['another category', ['Shop', 'Opened', 'Home']],
    ['another action', ['Page', 'Closed', 'Home']],
    ['another type', ['Page', 'Opened', 'My secret page']],
    ['the type of another action', ['Video', 'Played', 'Home']],
    ['no type, where there are some', ['Page', 'Opened']],
    ['a type, where there are none', ['Video', 'Paused', 'Short']],
    ['a word too many', ['Page', 'Opened', 'Home', 'and a secret']],
    ['a word that is a list', ['Page', 'Opened', ['Home']]],
    ['a word that every object knows', ['constructor', 'name', 'length']],
    ['words in one string', 'Page.Opened.Home'],
    ['words with names', { category: 'Page', action: 'Opened', type: 'Home' }],
    ['no words', []],
    ['nothing', null],
    ['nothing at all', undefined],
  ])('refuses %s', (_, event) => {
    expect(isOurs(event)).toBe(false)
  })

  it('refuses everything when the list is empty', () => {
    expect(ProductEvent.among({})(['Page', 'Opened', 'Home'])).toBe(false)
  })
})

describe('EventOf', () => {
  it('lets a wrong word fail before it runs', () => {
    const right: EventOf<typeof list>[] = [
      ['Page', 'Opened', 'Home'],
      ['Video', 'Paused'],
    ]
    const wrong: EventOf<typeof list>[] = [
      // @ts-expect-error -- no such type
      ['Page', 'Opened', 'Hoem'],
      // @ts-expect-error -- the type of another action
      ['Video', 'Played', 'Home'],
      // @ts-expect-error -- this action has types
      ['Page', 'Opened'],
      // @ts-expect-error -- and this one has none
      ['Video', 'Paused', 'Short'],
    ]

    expect(right.filter(isOurs)).toEqual(right)
    expect(wrong.filter(isOurs)).toEqual([])
  })
})
