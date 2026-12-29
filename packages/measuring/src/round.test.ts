import { describe, expect, it } from 'vitest'
import { Round } from './round.ts'

const MEASUREMENT = { group: 'Moving a stop', name: 'City map, whole', is: 52, unit: 'ms' }

const ROUND = {
  commit: '499aaea1c07d2be54f9f0d1a8c36e7b2d4905f13',
  committed: '2026-12-08T21:14:03Z',
  at: '2026-12-09T03:09:00Z',
  measurements: [MEASUREMENT],
}

const read = (sent: unknown) => Round.read(JSON.stringify(sent))

const refusalOf = (changed: object): string => {
  const reading = read({ ...ROUND, ...changed })
  return 'refused' in reading ? reading.refused : 'nothing'
}

const refusalAt = (changed: object): string =>
  refusalOf({ measurements: [{ ...MEASUREMENT, is: undefined, ...changed }] })

const valuesOf = (...measurements: readonly object[]) => {
  const reading = read({ ...ROUND, measurements })
  return 'read' in reading ? reading.read[0]?.measurements : reading.refused
}

// docs/specs/015-measurements/measurements.md, "A round"
describe('a round', () => {
  it('is read with what may be left out', () => {
    expect(read(ROUND)).toEqual({
      read: [
        {
          commit: ROUND.commit,
          committed: Date.UTC(2026, 11, 8, 21, 14, 3),
          at: Date.UTC(2026, 11, 9, 3, 9),
          isPushed: true,
          nth: null,
          speed: null,
          by: null,
          link: null,
          measurements: [
            {
              group: 'Moving a stop',
              name: 'City map, whole',
              measured: { is: 52 },
              unit: 'ms',
              budget: null,
              isMoreGood: null,
              means: null,
              how: null,
            },
          ],
        },
      ],
    })
  })

  it('is read with all that it may tell', () => {
    const all = {
      ...ROUND,
      at: '2026-12-09T04:09:00.5+01:00',
      pushed: false,
      nth: 4117,
      speed: 0.38,
      by: 'workflow',
      link: 'https://github.com/mona/tram/actions/runs/52271195490',
    }
    expect(read(all)).toMatchObject({
      read: [
        {
          at: Date.UTC(2026, 11, 9, 3, 9, 0, 500),
          isPushed: false,
          nth: 4117,
          speed: 0.38,
          by: 'workflow',
          link: all.link,
        },
      ],
    })
    const said = {
      ...MEASUREMENT,
      atMost: 50,
      more: 'bad',
      means: 'How long it stands.',
      how: 'yarn m',
    }
    expect(valuesOf(said)).toMatchObject([
      { budget: { atMost: 50 }, isMoreGood: false, means: 'How long it stands.', how: 'yarn m' },
    ])
  })

  it('may come with others', () => {
    expect(read([ROUND, { ...ROUND, at: '2026-12-10T03:09Z' }])).toMatchObject({
      read: [{ at: Date.UTC(2026, 11, 9, 3, 9) }, { at: Date.UTC(2026, 11, 10, 3, 9) }],
    })
    expect(read([])).toEqual({ refused: 'it has to hold something' })
    expect(read(Array.from({ length: 201 }, () => ROUND))).toEqual({
      refused: 'it has to be at most 200',
    })
    expect(Round.read('a round')).toEqual({ refused: 'it has to be JSON' })
  })

  it('knows of a value only its bound', () => {
    const { group, name } = MEASUREMENT
    expect(valuesOf({ group, name, under: 50, atMost: 50 })).toMatchObject([
      { measured: { under: 50 }, budget: { atMost: 50 } },
    ])
    expect(valuesOf({ group, name, over: 50, atLeast: 50 })).toMatchObject([
      { measured: { over: 50 }, budget: { atLeast: 50 } },
    ])
  })

  it('counts the middle one of what it tells several times', () => {
    const those = [90, 40, 60].map((is) => ({ ...MEASUREMENT, is }))
    const other = { ...MEASUREMENT, name: 'Line map, whole' }

    expect(valuesOf(...those, other)).toMatchObject([
      { name: 'City map, whole', measured: { is: 60 } },
      { name: 'Line map, whole', measured: { is: 52 } },
    ])
  })
})

describe('a round that is refused', () => {
  it('says what is wrong with it, and where', () => {
    expect(refusalOf({ commit: 'main' })).toBe(
      '0.commit has to be a commit, of 7 to 64 of the characters 0 to 9 and a to f',
    )
    const aMoment = 'has to be a moment, such as 2026-12-09T03:09:00Z'
    expect(refusalOf({ at: 'yesterday' })).toBe(`0.at ${aMoment}`)
    expect(refusalOf({ committed: '2026-13-41T03:09:00Z' })).toBe(`0.committed ${aMoment}`)
    expect(refusalOf({ nth: 0 })).toBe('0.nth has to be the number of a commit, counted from 1')
    expect(refusalOf({ speed: 0 })).toContain('0.speed has to be a number above 0')
    expect(refusalOf({ by: 'mona' })).toBe('0.by has to be workflow or hand')
    expect(refusalOf({ link: 'http://ferry.example' })).toContain('0.link has to be an address')
    expect(refusalOf({ pushed: 'yes' })).toBe('0.pushed has to be true or false')
    expect(refusalOf({ measurements: [] })).toBe('0.measurements has to hold something')
    expect(refusalOf({ title: 'Faster' })).toBe('0 has an unknown field: title')
  })

  it('has a measurement that says too much, too little or nothing that can be judged', () => {
    const where = '0.measurements.0'
    expect(refusalAt({})).toBe(`${where} has to have one of is, under and over`)
    expect(refusalAt({ is: 4, under: 5 })).toBe(`${where} has to have one of is, under and over`)
    expect(refusalAt({ is: 4, atMost: 5, atLeast: 5 })).toBe(`${where} has both atMost and atLeast`)
    expect(refusalAt({ is: -4 })).toBe(`${where}.is has to be a number of at least 0`)
    expect(refusalAt({ is: 4, unit: 'milliseconds!' })).toBe(
      `${where}.unit has to be 1 to 12 characters`,
    )
    expect(refusalAt({ is: 4, name: ' ' })).toBe(`${where}.name has to be 1 to 80 characters`)
    expect(refusalAt({ under: 80, atMost: 50 })).toBe(
      `${where} has a bound that does not tell whether it is over its budget`,
    )
    expect(refusalAt({ is: 4, atMost: 5, more: 'good' })).toBe(
      `${where} has a budget that says otherwise of more`,
    )
  })
})
