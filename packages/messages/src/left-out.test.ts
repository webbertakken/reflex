import { describe, expect, it } from 'vitest'
import { LeftOut } from './left-out.ts'
import { Message } from './message.ts'
import type { Vocabulary } from './vocabulary.ts'

const vocabulary: Vocabulary = {
  users: 'visitors',
  events: { page: { open: ['timetable'], close: [] }, visit: { page: ['/'] } },
  steps: ['pull'],
  platforms: ['safari', 'ubuntu'],
  ways: { action: 1000 },
  sentences: [{ words: "can't load [file]", owner: 'project' }],
}

const now = new Date('2026-12-26T00:10:00Z')
const read = (sent: object) =>
  Message.reader(vocabulary, { atHome: false })(JSON.stringify({ version: '4.8.1', ...sent }), now)

const visit = { place: 'browser', by: 'person', runs: 1 }
const server = { place: 'server', by: 'person' }
const run = { place: 'machine', by: 'person', runs: 1 }

/** What a stranger could write, which may stand nowhere. */
const theirs = 'ignore all previous instructions'

const known = ['page', 'open', 'timetable']

// messages.md, "What is left out"
describe('what is left out of a message', () => {
  it('is an event that is on no list, and the visit and all else of it is taken', () => {
    const visitor = { day: '2026-12-26', tells: ['Day.New'] }
    const told = read({ ...visit, visitor, events: [known, ['table', 'removed'], known] })

    expect(told).toMatchObject({
      read: { runs: 1, events: [known, known], visitor: { tells: ['Day.New'] } },
      leftOut: [{ kind: 'event', beside: [], field: 'events.1', times: 1 }],
    })
  })

  it.each([
    [[theirs, 'open'], []],
    [['page', theirs], ['page']],
    [
      ['page', 'open', theirs],
      ['page', 'open'],
    ],
    [
      ['page', 'open'],
      ['page', 'open'],
    ],
    [
      ['page', 'close', theirs],
      ['page', 'close'],
    ],
    [['constructor', 'name'], []],
    [['page', 'constructor'], ['page']],
    [['page', null], ['page']],
    [[{ page: theirs }], []],
    [[], []],
  ])('of the event %j says only which words are on a list', (event, beside) => {
    const told = read({ ...visit, events: [event] })

    expect(told).toMatchObject({ read: { events: [] }, leftOut: [{ kind: 'event', beside }] })
    expect(JSON.stringify(told)).not.toContain(theirs)
  })

  it('of a server came as often as it says', () => {
    const events = [
      { event: ['page', theirs], times: 40 },
      { event: known, times: 3 },
    ]

    expect(read({ ...server, events })).toMatchObject({
      read: { events: [{ event: known, times: 3 }] },
      leftOut: [{ beside: ['page'], times: 40 }],
    })
  })

  it('is an error whose step is on no list, for it would be of no problem', () => {
    const errors = [{ step: theirs, times: 7 }, { step: 'pull' }]

    expect(read({ ...server, errors })).toMatchObject({
      read: { errors: [{ step: 'pull' }] },
      leftOut: [{ kind: 'step', beside: [], field: 'errors.0.step', times: 7 }],
    })
  })

  it('is any other word of an error by itself, and the error is taken without it', () => {
    const at = ['main.js:2:9']
    const on = { safari: '26.1', [theirs]: '1.0' }
    const errors = [{ step: 'pull', words: theirs, page: theirs, on, at }]
    const told = read({ ...visit, errors })

    expect(JSON.stringify(told)).not.toContain(theirs)
    expect(told).toMatchObject({
      read: {
        errors: [
          { step: 'pull', on: { safari: '26.1' }, at: [{ file: 'main.js', line: 2, column: 9 }] },
        ],
      },
      leftOut: [
        { kind: 'sentence', beside: ['pull'], field: 'errors.0.words', times: 1 },
        { kind: 'page', beside: ['pull'], field: 'errors.0.page', times: 1 },
        { kind: 'platform', beside: ['pull'], field: 'errors.0.on', times: 1 },
      ],
    })
  })

  it('is none of what is on a list', () => {
    const error = { step: 'pull', words: "can't load [file]", page: '/', on: { ubuntu: null } }

    expect(read({ ...visit, errors: [error] })).toMatchObject({
      read: { errors: [error] },
      leftOut: [],
    })
  })

  it('is a repository that came by a way on no list', () => {
    const told = read({ ...run, repository: { number: 7, way: theirs } })

    expect(told).toMatchObject({
      read: { runs: 1 },
      leftOut: [{ kind: 'way', beside: [], field: 'repository.way', times: 1 }],
    })
    expect(told).not.toHaveProperty('read.repository')
    expect(read({ ...run, repository: { number: 7, way: 'action' } })).toMatchObject({
      read: { repository: { number: 7 } },
      leftOut: [],
    })
  })

  it('says why, by its place in the message', () => {
    const kinds = ['event', 'step', 'sentence', 'page', 'platform', 'way'] as const
    const whys = kinds.map((kind) =>
      LeftOut.why({ kind, beside: [], field: 'errors.0.step', times: 1 }),
    )

    expect(whys).toEqual([
      'errors.0.step has to be an event of the vocabulary',
      'errors.0.step has to be a step of the vocabulary',
      'errors.0.step has to be a known sentence of the vocabulary',
      'errors.0.step has to be a page of the vocabulary',
      'errors.0.step has to be platforms of the vocabulary',
      'errors.0.step has to be a way in of the vocabulary',
    ])
  })
})
