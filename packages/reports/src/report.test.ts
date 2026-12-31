import { describe, expect, it } from 'vitest'
import { Report } from './report.ts'

const least = {
  id: '0f8b2c1e-6a57-4a0e-9d0b-3b5f7a1c9e42',
  kind: 'bug',
  title: 'The timetable jumps back to today',
  reporter: { id: 'u_81f2', name: 'Ada', kind: 'account' },
}

const whole = {
  ...least,
  details: 'I chose Saturday, opened a tram, and came back.',
  version: '1.4.2',
  page: '/timetable',
  context: [
    ['Dialog', 'Settings'],
    ['Viewport', '1429 x 894 @ 1.96x'],
  ],
  errors: [{ at: '2026-12-31T08:29:14Z', said: "TypeError: can't read 'day' of undefined" }],
  picture: {
    data: `data:image/jpeg;base64,${btoa('\u{ff}\u{d8}\u{ff}…'.slice(0, 3))}`,
    source: 'captured',
  },
}

const read = (report: unknown) => Report.read(JSON.stringify(report))

describe('a report', () => {
  it('needs an id, a kind, a title and a reporter alone', () => {
    expect(read(least)).toEqual({
      read: {
        ...least,
        details: null,
        version: null,
        page: null,
        context: [],
        errors: [],
        picture: null,
      },
    })
  })

  it('holds all that it was sent with', () => {
    const { picture, ...words } = whole
    expect(read(whole)).toEqual({
      read: {
        ...words,
        picture: {
          type: 'image/jpeg',
          bytes: new Uint8Array([0xff, 0xd8, 0xff]),
          source: picture.source,
        },
      },
    })
  })

  it('takes null for what is not there', () => {
    const nothing = { details: null, version: null, page: null, picture: null }
    expect(read({ ...least, ...nothing })).toEqual(read(least))
  })

  it.each([
    [{ kind: 'praise' }, 'kind has to be bug or idea'],
    [{ title: '' }, 'title has to be 1 to 200 characters'],
    [{ title: '  \n ' }, 'title has to be 1 to 200 characters'],
    [{ title: 'a'.repeat(201) }, 'title has to be 1 to 200 characters'],
    [{ details: 'a'.repeat(5001) }, 'details has to be a text of at most 5000 characters'],
    [{ id: 'not one' }, 'id has to be 8 to 64 letters, digits and dashes'],
    [
      { reporter: { ...least.reporter, id: '' } },
      'reporter.id has to be a text of 1 to 128 characters',
    ],
    [
      { reporter: { ...least.reporter, name: 'a'.repeat(101) } },
      'reporter.name has to be a text of 1 to 100 characters',
    ],
    [
      { reporter: { ...least.reporter, kind: 'robot' } },
      'reporter.kind has to be account, guest or anonymous',
    ],
    [{ version: 'v'.repeat(65) }, 'version has to be a text of at most 64 characters'],
    [{ page: '/'.repeat(1001) }, 'page has to be a text of at most 1000 characters'],
    [
      { context: Array.from({ length: 41 }, () => ['Dialog', 'Settings']) },
      'context has to be at most 40',
    ],
    [{ context: ['Dialog'] }, 'context.0 has to be a name and a value'],
    [
      { context: [['a'.repeat(41), 'Settings']] },
      'context.0.0 has to be a text of 1 to 40 characters',
    ],
    [
      { context: [['Dialog', 'a'.repeat(501)]] },
      'context.0.1 has to be a text of at most 500 characters',
    ],
    [{ errors: Array.from({ length: 21 }, () => whole.errors[0]) }, 'errors has to be at most 20'],
    [
      { errors: [{ at: 'yesterday', said: 'Error' }] },
      'errors.0.at has to be a moment like 2026-12-31T08:29:14Z',
    ],
    [
      { errors: [{ at: '2026-12-31T08:29:14Z', said: 'a'.repeat(1001) }] },
      'errors.0.said has to be a text of at most 1000 characters',
    ],
    [
      { picture: { data: 'data:image/png;base64,AAAA', source: 'captured' } },
      'picture.data has to be a PNG, a JPEG or a WebP of at most 1 MB, as data:image/…;base64,…',
    ],
    [
      { picture: { ...whole.picture, source: 'drawn' } },
      'picture.source has to be captured or uploaded',
    ],
    [{ email: 'ada@example.com' }, 'it has an unknown field: email'],
  ])('is refused whole when something is wrong: %j', (wrong, why) => {
    expect(read({ ...least, ...wrong })).toEqual({ refused: why })
  })

  it('has to be JSON', () => {
    expect(Report.read('The timetable jumps')).toEqual({ refused: 'it has to be JSON' })
  })

  it.each([
    ['account', 200],
    ['guest', 20],
    ['anonymous', 20],
  ] as const)('of an %s comes at most %i times a day', (kind, most) => {
    expect(Report.mostInADay(kind)).toBe(most)
  })

  it('counts as ten messages, and one with a picture as a hundred', () => {
    expect([Report.weight({ picture: null }), Report.weight({ picture: {} })]).toEqual([10, 100])
  })
})
