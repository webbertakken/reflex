import { describe, expect, it } from 'vitest'
import { ProjectEvent, type EventList, type EventOf } from './project-event.ts'

const list = {
  Page: { Opened: ['Home', 'Article'] },
  Video: { Played: ['Short', 'Long'], Paused: [] },
} as const satisfies EventList

const isOurs = ProjectEvent.among(list)

const throughTheList = (): never => {
  throw new Error('it went through the list')
}

describe('ProjectEvent.all', () => {
  it('names every event of a list', () => {
    expect(ProjectEvent.all(list)).toEqual([
      ['Page', 'Opened', 'Home'],
      ['Page', 'Opened', 'Article'],
      ['Video', 'Played', 'Short'],
      ['Video', 'Played', 'Long'],
      ['Video', 'Paused'],
    ])
  })
})

describe('ProjectEvent.among', () => {
  it('takes every event of the list', () => {
    expect(ProjectEvent.all(list).filter((event) => !isOurs(event))).toEqual([])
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

  it('takes an action without a type only where its list has that too', () => {
    const either = ProjectEvent.among({ Page: { Opened: ['', 'Home'] } })

    expect(either(['Page', 'Opened'])).toBe(true)
    expect(either(['Page', 'Opened', 'Home'])).toBe(true)
    expect(either(['Page', 'Opened', ''])).toBe(false)
  })

  // architecture.md, "While nobody asks"
  it('goes through no list before it is asked, for one may have twenty thousand events', () => {
    const closed = new Proxy(list, { ownKeys: throughTheList })

    expect(ProjectEvent.among(closed)(['Video', 'Paused'])).toBe(true)
    expect(() => ProjectEvent.all(closed)).toThrow('it went through the list')
  })

  it('refuses everything when the list is empty', () => {
    expect(ProjectEvent.among({})(['Page', 'Opened', 'Home'])).toBe(false)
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

  it('takes two words or three where the list is open, and no other number', () => {
    const right: EventOf<EventList>[] = [
      ['Video', 'Paused'],
      ['Video', 'Played', 'Short'],
    ]
    const wrong: EventOf<EventList>[] = [
      // @ts-expect-error -- an event has an action
      ['Video'],
      // @ts-expect-error -- and no fourth word
      ['Video', 'Played', 'Short', 'Twice'],
      // @ts-expect-error -- each of its words is a text
      ['Video', 'Played', 7],
    ]

    expect(right.filter(isOurs)).toEqual(right)
    expect(wrong.filter(isOurs)).toEqual([])
  })

  it('holds the words that are known as strictly as ever where only the types are open', () => {
    type Opened = {
      readonly Page: { readonly Opened: readonly string[]; readonly Left: readonly [] }
    }
    const right: EventOf<Opened>[] = [
      ['Page', 'Opened'],
      ['Page', 'Opened', 'Home'],
      ['Page', 'Left'],
    ]
    const wrong: EventOf<Opened>[] = [
      // @ts-expect-error -- no such action
      ['Page', 'Closed'],
      // @ts-expect-error -- this action has no types
      ['Page', 'Left', 'Home'],
    ]

    expect([right.length, wrong.length]).toEqual([3, 2])
  })
})
