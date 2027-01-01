import { describe, expect, it } from 'vitest'
import { Ledger } from './ledger.ts'
import { memory } from './memory.ts'
import { Schema } from './schema.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const now = Date.parse('2026-12-31T12:00:00Z')
const midnight = Date.parse('2026-12-31T00:00:00Z')

const vocabulary = {
  users: 'visits',
  steps: ['pull'],
  events: { page: { open: [] } },
  sentences: [],
}

const visit = (version: string, more: object = {}) =>
  JSON.stringify({ place: 'browser', version, by: 'person', runs: 1, ...more })

/** A ledger with problem 1, which an agent has. */
const open = () => {
  const sql = memory()
  const ledger = Ledger.open(sql, { atHome: false })
  ledger.publish(JSON.stringify(vocabulary), now - 3 * DAY)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')
  kept.take(visit('1.4.2', { errors: [{ step: 'pull' }] }), now - 2 * DAY)
  kept.decide(1, 'repair', now - 2 * DAY)
  kept.act(1, { does: 'take', agent: 'mender-1' }, now - 2 * DAY)

  let ids = 0
  const write = (told: object, at = now) =>
    kept.notes.take(JSON.stringify({ id: `note-${(ids += 1)}-of-ada`, ...told }), at)
  const mend = (version = '1.4.3', found = 'The day was kept with the tram.') => {
    kept.act(1, { does: 'done', agent: 'mender-1', version, found }, now - 2 * HOUR)
    kept.take(visit(version), now - HOUR)
  }
  const today = () => kept.notes.day({ begins: [midnight - DAY, midnight, midnight + DAY], nth: 1 })
  return { sql, kept, write, mend, today }
}

// docs/specs/017-daybook/daybook.md
describe('a note', () => {
  it('is kept with all that its writer said, and stands on its day', () => {
    const { write, today } = open()
    const at = '2026-12-31T08:00:00Z'
    const told = { title: 'The day', kind: 'lesson', about: ['1', '1.4.3'], agent: 'mender-1', at }
    expect(write({ says: 'It was kept twice.', ...told })).toEqual({
      number: 1,
      isNew: true,
      offers: [],
    })
    write({ says: 'Yesterday.' }, now - DAY)

    expect(today()).toMatchObject({
      each: [1, 1],
      notes: [{ key: '1', says: 'It was kept twice.', ...told, at: Date.parse(at) }],
    })
  })

  it('is there once, however often it is sent', () => {
    const { kept, today } = open()
    const same = JSON.stringify({ id: 'the-same-one', says: 'Once.' })
    kept.notes.take(same, now)
    expect(kept.notes.take(same, now)).toEqual({ number: 1, isNew: false, offers: [] })
    expect(today().notes).toHaveLength(1)
  })

  it('is never of a day that did not come yet', () => {
    const { write, today } = open()
    write({ says: 'Early.', at: '2027-03-01T08:00:00Z' })
    expect(today().notes).toMatchObject([{ at: now, kind: null, title: null, agent: null }])
  })

  it('is refused when it is wrong, or is about what is not there', () => {
    const { write } = open()
    expect(write({ says: '' })).toHaveProperty('refused')
    for (const about of ['9', 'reports/9', 'measured/map', 'happened/page/close', 'happened/x/y'])
      expect(write({ says: 'So.', about: [about] })).toEqual({ refused: `there is no ${about}` })
    expect(write({ says: 'So.', about: ['happened/page/open'] })).toHaveProperty('number')
  })

  it('counts among the messages of the month, and finds no room past the most', () => {
    const { kept } = open()
    kept.notes.take(JSON.stringify({ id: 'the-first-one', says: 'So.' }), now)
    expect(kept.uses(now).messages.came).toBe(11)
    const more = JSON.stringify({ id: 'the-second-one', says: 'So.' })
    expect(kept.notes.take(more, now, 11)).toEqual({ tooMany: 'this month' })
    expect(kept.uses(now).messages.refused).toBe(1)
  })

  it('that names nothing is offered what was broken or mended then', () => {
    const { write, kept } = open()
    expect(write({ says: 'So.' })).toMatchObject({ offers: [{ number: 1 }] })
    expect(kept.notes.name(1, '{"about":["1"]}')).toEqual({ done: true })
    expect(kept.whole(1, now)?.notes).toMatchObject([{ says: 'So.', about: ['1'] }])

    expect(kept.notes.name(1, '{"about":["9"]}')).toEqual({ refused: 'there is no 9' })
    expect(kept.notes.name(1, '{}')).toHaveProperty('refused')
    expect(kept.notes.name(7, '{"about":["1"]}')).toEqual({ refused: 'there is no note 7' })
  })

  it('can be taken back for an hour', () => {
    const { write, kept } = open()
    write({ says: 'So.', about: ['1'] })
    write({ says: 'And so.' })
    expect(kept.notes.takeBack(1, now + HOUR)).toEqual({ done: true })
    expect(kept.whole(1, now)?.notes).toEqual([])
    expect(kept.notes.takeBack(2, now + HOUR + 1)).toEqual({
      refused: 'it is older than an hour, so write another one',
    })
  })
})

describe('what an agent found at the end of a repair', () => {
  it('is a note as well, and stands beside the repair that came out', () => {
    const { mend, today, kept } = open()
    expect(kept.notes.last()).toBeNull()
    expect(kept.news(now, now, 4).hasNotes).toBe(false)
    mend()

    expect(today()).toMatchObject({
      notes: [{ key: 'repair-1', says: 'The day was kept with the tram.', about: ['1', '1.4.3'] }],
      repairs: [{ problem: { number: 1 }, stands: 'said' }],
    })
    expect(kept.notes.last()).toBe(now - 2 * HOUR)
    expect(kept.news(now, now, 4).hasNotes).toBe(true)
    // The way of the repair tells it there.
    expect(kept.whole(1, now)?.notes).toEqual([])
  })

  it('says whether it was proven, and that it did not hold once an error came in spite of it', () => {
    const { sql, mend, today, kept } = open()
    mend()
    sql.run(`UPDATE tasks SET proven = ?`, now)
    expect(today().repairs).toMatchObject([{ stands: 'proven' }])
    sql.run(`UPDATE tasks SET proven = NULL`)
    kept.take(visit('1.4.3', { errors: [{ step: 'pull' }] }), now)
    expect(today().repairs).toMatchObject([{ stands: 'failed' }])
  })
})

describe('the notes of every day', () => {
  it('are found by their words, whatever the capitals, and by their kind', () => {
    const { write, kept } = open()
    write({ says: 'The Timetable forgot.', kind: 'lesson' }, now - DAY)
    write({ says: 'A clock.', title: 'The timetable again', kind: 'lesson' })
    write({ says: 'A clock.', kind: 'idea' })

    const found = (...words: string[]) => kept.find(words, now, 1).notes
    expect(found('timetable')).toMatchObject({ all: 2, first: [{ key: '2' }] })
    expect(found('clock', 'TIMETABLE')).toMatchObject({ all: 1 })
    expect(found()).toEqual({ all: 0, first: [] })

    const lessons = (before: number, most = 9) =>
      kept.notes.ofKind('lesson', before, most).map(({ key }) => key)
    expect(lessons(now + 1)).toEqual(['2', '1'])
    expect(lessons(now + 1, 1)).toEqual(['2'])
    expect(lessons(now)).toEqual(['1'])
  })
})

it('has its tables in a ledger that was there before it', () => {
  const sql = memory()
  Ledger.open(sql, { atHome: false }).publish(JSON.stringify(vocabulary), now)
  for (const table of ['notes', 'note_signals']) sql.run(`DROP TABLE ${table}`)
  sql.run(`UPDATE tables SET number = number - 1`)
  expect(Schema.update(sql)).not.toBeNull()
  expect(Ledger.open(sql, { atHome: false }).kept()?.notes.last()).toBeNull()
})
