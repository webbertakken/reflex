import { describe, expect, it } from 'vitest'
import { Note } from './note.ts'

const note = { id: '5d1c7e0a-93b4', says: 'The day was kept with the tram.' }
const read = (told: object) => Note.read(JSON.stringify(told))

// docs/specs/017-daybook/daybook.md, "A note"
describe('a note', () => {
  it('needs its words alone', () => {
    expect(read(note)).toEqual({ read: { ...note, about: [] } })
  })

  it('may say what it is called, what it is, what it is about, who wrote it and when', () => {
    const whole = {
      ...note,
      title: ' The timetable ',
      kind: 'lesson',
      about: ['51', '1.4.3'],
      agent: 'mender-7f3a',
      at: '2026-12-31T19:56:00Z',
    }
    expect(read(whole)).toEqual({
      read: {
        ...whole,
        title: 'The timetable',
        about: [
          { is: 'problem', number: 51 },
          { is: 'version', name: '1.4.3' },
        ],
        at: Date.parse(whole.at),
      },
    })
  })

  it('keeps no secret of whoever wrote it', () => {
    const told = read({ ...note, says: 'Ask ada@harbour.example.' })
    expect(told).toMatchObject({ read: { says: 'Ask <mail address>.' } })
  })

  it.each([
    [{ ...note, says: '  ' }, 'says has to be a text of 1 to 4000 characters'],
    [{ ...note, id: 'short' }, 'id has to be 8 to 64 letters, digits, dashes and underscores'],
    [{ ...note, kind: 'rant' }, 'kind has to be one of lesson, idea, left, said'],
    [{ ...note, at: 'today' }, 'at has to be a moment like 2026-12-31T08:29:14Z'],
    [
      { ...note, about: ['the timetable'] },
      'about.0 has to be a problem like 51, a version, or an address like reports/12, happened/build/end or measured/map',
    ],
    [{ ...note, about: Array.from({ length: 9 }, () => '51') }, 'about has to be at most 8'],
    [{ ...note, mood: 1 }, 'it has an unknown field: mood'],
  ])('is refused with the reason: %o', (told, refused) => {
    expect(read(told)).toEqual({ refused })
  })
})

describe('what a note is about', () => {
  it('can be named later', () => {
    expect(Note.readAbout('{"about":["51"]}')).toEqual({
      read: { about: [{ is: 'problem', number: 51 }] },
    })
    expect(Note.readAbout('{"about":[]}')).toHaveProperty('refused')
  })
})
