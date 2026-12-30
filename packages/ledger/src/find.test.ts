import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const start = Date.parse('2026-12-01T00:00:00Z')

const disk = 'no space left on device while unpacking [archive]'

const vocabulary = {
  users: 'visits',
  steps: ['fetch', 'unpack', 'pull 1'],
  events: { build: { start: [], end: ['well', 'badly'] } },
  sentences: [
    { words: disk, owner: 'project', means: 'Downloads fill the disk.', repair: 'a full Volume' },
    { words: 'no such package: [package]', owner: 'user' },
  ],
}

const agent = 'mender-1'
const later = start + 2 * DAY

/** Three problems: a full disk, a package that is not there, and an unknown error that comes most. */
const open = () => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), start - 40 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const tell = (now: number, message: object) =>
    kept.take(
      JSON.stringify({ place: 'browser', version: '1.0.0', by: 'person', runs: 1, ...message }),
      now,
    )
  tell(start, { errors: [{ step: 'unpack', words: disk }] })
  tell(start + 1, { errors: [{ step: 'fetch', words: 'no such package: [package]' }] })
  for (let nth = 2; nth < 9; nth++) tell(start + nth * HOUR, { errors: [{ step: 'fetch' }] })

  const find = (words: readonly string[], now = later, most = 9) => {
    const { problems, events, since } = kept.find(words, now, most)
    return {
      since,
      problems: problems.first.map(({ number }) => number),
      events: events.first.map((one) => [
        one.is === 'event' ? one.event.join(' ') : `${one.is} ${one.name}`,
        one.count,
      ]),
      all: [problems.all, events.all],
    }
  }
  return { ...kept, tell, find }
}

// docs/specs/004-interface-design/parts.md, "Find"
describe('what is found in a project', () => {
  it.each([
    ['its number', ['2'], [2]],
    ['its step', ['unpack'], [1]],
    ['its known words', ['package:'], [2]],
    ['a blank in them', ['[archive]'], [1]],
    ['what it means', ['fill'], [1]],
    ['its kind of repair', ['volume'], [1]],
    ['words however they are written', ['DISK', 'downloads'], [1]],
    ['words of which it has only one', ['disk', 'package'], []],
    ['the end of one and the start of the next', ['unpackno'], []],
  ])('is a problem by %s', (_, words, numbers) => {
    expect(open().find(words).problems).toEqual(numbers)
  })

  it('stands by what waiting costs, after that very number and what asks something', () => {
    const ledger = open()

    // The second is an error of its user, for which nobody is asked anything.
    expect(ledger.find([]).problems).toEqual([3, 1, 2])
    expect(ledger.find(['fetch']).problems).toEqual([3, 2])
    // The first costs less than this one does, which has a 1 in its step.
    for (let nth = 2; nth < 9; nth++) {
      ledger.tell(start + nth * HOUR, { errors: [{ step: 'pull 1' }] })
    }
    expect(ledger.find(['1']).problems).toEqual([1, 4])
  })

  it('is also what was proven, is only counted, or was forgotten long ago', () => {
    const ledger = open()
    ledger.decide(3, 'only count', later)
    ledger.decide(1, 'repair', later)
    ledger.act(1, { does: 'take', agent }, later)
    ledger.act(1, { does: 'done', agent, version: '1.0.1' }, later)

    ledger.sweep(start + 60 * DAY)
    expect(ledger.find([], start + 60 * DAY).problems).toEqual([3, 2, 1])
  })

  it('is an event that happened in the last 30 days, today among them, the most frequent first', () => {
    const ledger = open()
    const [well, badly] = [
      ['build', 'end', 'well'],
      ['build', 'end', 'badly'],
    ]
    ledger.tell(start + 9 * DAY, { events: [badly, well, badly] })
    ledger.tell(start + 9 * DAY, { by: 'test', events: [['build', 'start']] })

    expect(ledger.find(['build'], start + 14 * DAY).events).toEqual([
      ['build end badly', 2],
      ['build end well', 1],
    ])
    expect(ledger.find(['BADLY', 'end'], start + 14 * DAY).events).toEqual([['build end badly', 2]])
    expect(ledger.find(['endbadly'], start + 14 * DAY).events).toEqual([])
    expect(ledger.find(['build'], start + 9 * DAY + 1).all).toEqual([0, 2])
    expect(ledger.find(['build'], start + 38 * DAY).all).toEqual([0, 2])
    expect(ledger.find(['build'], start + 39 * DAY).all).toEqual([0, 0])
    expect(ledger.find(['build'], start + 14 * DAY, 1)).toMatchObject({
      events: [['build end badly', 2]],
      all: [0, 2],
    })
  })

  it('is an event by what its makers call it, and by the groups that it is in', () => {
    const ledger = open()
    const [well, badly] = [
      ['build', 'end', 'well'],
      ['build', 'end', 'badly'],
    ]
    ledger.tell(start, { events: [badly, well] })
    ledger.takeNames(
      JSON.stringify({
        names: [{ events: [badly], name: 'Crashes', means: 'A build broke.', more: 'bad' }],
        groups: [{ name: 'What hurts', means: 'What went wrong?', holds: ['Crashes'] }],
      }),
    )

    expect(ledger.find(['crash'], later).events).toEqual([['build end badly', 1]])
    expect(ledger.find(['hurts', 'end'], later).events).toEqual([['build end badly', 1]])
    expect(ledger.find(['build'], later).all).toEqual([0, 2])
  })

  it('is a group or a timing by its own name, which its events do not have', () => {
    const ledger = open()
    const badly = ['build', 'end', 'badly']
    ledger.tell(start, { events: [badly, ['build', 'end', 'well']] })
    ledger.takeNames(
      JSON.stringify({
        names: [{ events: [badly], name: 'Crashes', means: 'A build broke.' }],
        groups: [{ name: 'What hurts', means: 'What went wrong?', holds: ['Crashes'] }],
        timings: [
          { name: 'Wait', means: 'How long?', ranges: [{ events: [['build', 'end', 'well']] }] },
        ],
      }),
    )

    expect(ledger.find(['hurts'], later).events).toEqual([
      ['group What hurts', 1],
      ['build end badly', 1],
    ])
    expect(ledger.find(['wait'], later).events).toEqual([['timing Wait', 1]])
  })

  it('knows of which day the first events are', () => {
    const ledger = open()
    const sinceOf = () => ledger.find(['build'], later).since

    expect(sinceOf()).toBeNull()
    ledger.tell(start + HOUR, { events: [['build', 'end', 'well']] })
    ledger.tell(start + DAY, { events: [['build', 'end', 'well']] })
    expect(sinceOf()).toBe(start)
  })

  it('has no more of each than there is room for, and says how many there are', () => {
    expect(open().find([], later, 2)).toMatchObject({ problems: [3, 1], all: [3, 0] })
  })

  it('is a page apart from what else happened, by its name or its path, the nearest name first', () => {
    const ledger = Ledger.open(memory(), { atHome: false })
    const paths = ['/', '/trams/', '/night-trams/', '/timetrams/']
    const events = { visit: { page: paths, part: ['/trams'] }, tram: { came: [] } }
    ledger.publish(JSON.stringify({ users: 'visits', events }), start)
    const kept = ledger.kept()
    const visits = paths.flatMap((path) =>
      Array.from({ length: path.length }, () => ['visit', 'page', path]),
    )
    const all = [...visits, ['visit', 'part', '/trams'], ['tram', 'came']]
    const message = { place: 'browser', version: '1.0.0', by: 'person', runs: 1, events: all }
    kept?.take(JSON.stringify(message), start)
    kept?.takeNames(
      JSON.stringify({
        names: [{ events: [['visit', 'page', '/']], name: 'Trams', means: 'Home.' }],
      }),
    )
    const pathsOf = (words: readonly string[]) =>
      kept?.find(words, later, 9).pages.first.map((one) => one.is === 'event' && one.event[2])

    expect(pathsOf(['trams'])).toEqual(['/', '/night-trams/', '/trams/', '/timetrams/'])
    // Each is in the group of all pages, and of those the most visited stands first.
    expect(pathsOf(['page'])).toEqual(['/night-trams/', '/timetrams/', '/trams/', '/'])
    expect(pathsOf(['visit'])).toEqual([])
    expect(kept?.find(['tram'], later, 9).events.first.map(({ name }) => name)).toEqual([
      'tram came',
    ])
  })

  it('is a page by its path alone where one name stands for all pages', () => {
    const ledger = Ledger.open(memory(), { atHome: false })
    const paths = ['/tram/[line]', '/tram/']
    ledger.publish(JSON.stringify({ users: 'visits', events: { visit: { page: paths } } }), start)
    const kept = ledger.kept()
    const events = [...paths, '/tram/'].map((path) => ['visit', 'page', path])
    const message = { place: 'browser', version: '1.0.0', by: 'person', runs: 1, events }
    kept?.take(JSON.stringify(message), start)
    const named = { events: [['visit', 'page']], name: 'Pages seen: [type]', means: 'Seen [type].' }
    kept?.takeNames(JSON.stringify({ names: [named] }))

    const namesOf = (word: string) =>
      kept?.find([word], later, 9).pages.first.map(({ name, far }) => [name, far])
    expect(namesOf('seen')).toEqual([])
    expect(namesOf('tram')).toEqual([
      ['visit page /tram/', 2],
      ['visit page /tram/[line]', 2],
    ])
  })
})
