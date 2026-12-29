import type { MeasurementTaken } from '@reflex/ledger'
import { describe, expect, it } from 'vitest'
import { roundsTaken } from './rounds-taken.ts'
import { mona, open, vocabulary } from './try-door.ts'

const drag = { group: 'Moving a stop', name: 'City map', is: 60, unit: 'ms', atMost: 50 }

const round = (day: number, ...measurements: readonly object[]) => ({
  commit: `499aae${day}`,
  committed: `2026-12-${day}T21:14:03Z`,
  at: `2026-12-${day}T23:09:00Z`,
  measurements,
})

/** A Reflex that knows mona/tram, and is handed these rounds. */
const measure = async (body: unknown, init: RequestInit = {}, path = '/mona/tram/rounds') => {
  const reflex = open()
  await reflex.ask('/mona/tram', {
    method: 'PUT',
    body: JSON.stringify(vocabulary),
    headers: mona,
  })
  const words = typeof body === 'string' ? body : JSON.stringify(body)
  const answer = await reflex.ask(path, { method: 'POST', body: words, headers: mona, ...init })
  return { ...reflex, answer }
}

// docs/specs/015-measurements/measurements.md, "How it comes in"
describe('rounds of measuring', () => {
  it('are taken, and the answer says what they mean', async () => {
    const { answer, logged, ask } = await measure(round(20, drag))

    expect(answer).toEqual([
      200,
      [
        'One round came, of one measurement.',
        'One was over its budget once. Measure it again, for one round may be chance:',
        '- Moving a stop, City map',
      ].join('\n'),
    ])
    expect(logged.at(-1)).toEqual({
      level: 'info',
      what: 'rounds of measuring were taken',
      project: 'mona/tram',
    })

    const body = JSON.stringify([round(21, drag), round(22, drag)])
    const again = await ask('/mona/tram/rounds', { method: 'POST', body, headers: mona })
    expect(again).toEqual([
      200,
      [
        '2 rounds came, of one measurement.',
        'One went over its budget:',
        '- Moving a stop, City map',
      ].join('\n'),
    ])
  })

  it('are refused with where they are wrong, and the log repeats none of it', async () => {
    const { answer, logged } = await measure(round(20, { ...drag, is: 'fast' }))

    expect(answer).toEqual([400, '0.measurements.0.is has to be a number of at least 0'])
    expect(logged.at(-1)).toEqual({
      level: 'warn',
      what: 'rounds of measuring were refused',
      project: 'mona/tram',
    })
    const late = await measure({ ...round(20, drag), at: '2036-12-20T23:09:00Z' })
    expect(late.answer).toEqual([400, 'the round of 2036-12-20T23:09:00.000Z is still to come'])
  })

  it.each([
    ['without a key', { headers: {} }, '/mona/tram/rounds', 401],
    ['for a project that is not there', {}, '/mona/ferry/rounds', 404],
    ['by another way', { method: 'PUT' }, '/mona/tram/rounds', 405],
  ])('are not taken %s', async (_, init, path, status) => {
    const { answer } = await measure(round(20, drag), init, path)

    expect(answer[0]).toBe(status)
  })

  it('are at most 4 MB', async () => {
    const { answer } = await measure('{}'.padEnd(4 * 1024 * 1024 + 1))

    expect(answer).toEqual([413, 'This takes at most 4096 KB.'])
  })

  it('count among the messages of a month', async () => {
    const reflex = open()
    await reflex.ask('/mona', {
      method: 'PUT',
      body: JSON.stringify({ most: { messages: 1 } }),
      headers: { authorization: 'Bearer a key' },
    })
    await reflex.ask('/mona/tram', {
      method: 'PUT',
      body: JSON.stringify(vocabulary),
      headers: mona,
    })
    const send = (day: number) =>
      reflex.ask('/mona/tram/rounds', {
        method: 'POST',
        body: JSON.stringify(round(day, drag)),
        headers: mona,
      })

    expect((await send(20))[0]).toBe(200)
    expect(await send(21)).toEqual([429, 'This project told all that it may this month.'])
  })
})

const taken = (
  state: MeasurementTaken['state'],
  was: MeasurementTaken['was'],
  count = 1,
): readonly MeasurementTaken[] =>
  Array.from({ length: count }, (_, nth) => ({
    group: 'Zooming',
    name: `Map ${nth + 1}`,
    path: `zooming-map-${nth + 1}`,
    state,
    was,
  }))

describe('what the makers hear of their rounds', () => {
  it('is that nothing is wrong', () => {
    expect(roundsTaken(1, taken('within', null, 38))).toBe(
      'One round came, of 38 measurements.\nNothing is over its budget.',
    )
  })

  it('is how each of them stands that is not simply within its budget', () => {
    const all = [
      ...taken('over', 'over once', 2),
      ...taken('over', 'over', 2),
      ...taken('over once', 'within', 2),
      ...taken('too close', 'within', 2),
      ...taken('back', 'over', 2),
      ...taken('back', 'back', 2),
      ...taken('worse', 'within', 2),
    ]

    const words = roundsTaken(3, all)
    expect(words.split('\n').filter((line) => !line.startsWith('-'))).toEqual([
      '3 rounds came, of 14 measurements.',
      '2 went over their budget:',
      '2 are still over it:',
      '2 were over their budget once. Measure them again, for one round may be chance:',
      '2 are too close to their budget to tell:',
      '2 are within it again:',
    ])
  })

  it('names twenty of a kind, and counts the others', () => {
    const lines = roundsTaken(1, taken('over', null, 23)).split('\n')

    expect(lines).toHaveLength(23)
    expect(lines.at(-1)).toBe('- and 3 more')
  })

  it.each([
    ['over', 'over', 'One is still over its budget:'],
    ['too close', 'within', 'One is too close to its budget to tell:'],
    ['back', 'over', 'One is within its budget again:'],
  ] as const)('speaks of a single one: %s', (state, was, words) => {
    expect(roundsTaken(1, taken(state, was)).split('\n')[1]).toBe(words)
  })
})
