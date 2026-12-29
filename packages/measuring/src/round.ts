import { fields, listOf, Reader, wholeNumber, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { Budget, Measured } from './measured.ts'

/** What one round found of one thing. */
export type MeasurementTold = {
  readonly group: string
  readonly name: string
  readonly measured: Measured
  readonly unit: string | null
  readonly budget: Budget | null
  /** Whether more of it is good, or null when nobody said so. */
  readonly isMoreGood: boolean | null
  readonly means: string | null
  /** The command that takes it again. */
  readonly how: string | null
}

/** One go of measuring, at one commit, on one machine: docs/specs/015-measurements/measurements.md. */
export type Round = {
  readonly commit: string
  /** When the commit was made, which says where among all others it stands. */
  readonly committed: number
  readonly at: number
  /** Whether that commit is on the main branch, and nothing was changed after it. */
  readonly isPushed: boolean
  /** Which commit of the main branch it is, counted from the first one. */
  readonly nth: number | null
  /** How fast its machine was beside the reference. */
  readonly speed: number | null
  readonly by: 'workflow' | 'hand' | null
  readonly link: string | null
  readonly measurements: readonly MeasurementTold[]
}

const MOST_ROUNDS = 200
const MOST_MEASUREMENTS = 500

const text = (most: number) => {
  const needs = `has to be 1 to ${most} characters`
  return v.pipe(v.string(needs), v.trim(), v.minLength(1, needs), v.maxLength(most, needs))
}

const A_MOMENT = 'has to be a moment, such as 2026-12-09T03:09:00Z'
const moment = v.pipe(
  v.string(A_MOMENT),
  v.regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/, A_MOMENT),
  v.transform(Date.parse),
  v.number(A_MOMENT),
)

const A_COMMIT = 'has to be a commit, of 7 to 64 of the characters 0 to 9 and a to f'
const A_VALUE = 'has to be a number of at least 0'
const value = v.pipe(v.number(A_VALUE), v.finite(A_VALUE), v.minValue(0, A_VALUE))
const A_SPEED = 'has to be a number above 0, where 1 is as fast as the reference'
const A_LINK = 'has to be an address that begins with https://, of at most 500 characters'

const single = (told: object, among: readonly string[]): boolean =>
  among.filter((one) => one in told).length === 1

const measurement = v.pipe(
  fields({
    group: text(80),
    name: text(80),
    is: v.exactOptional(value),
    under: v.exactOptional(value),
    over: v.exactOptional(value),
    unit: v.exactOptional(text(12)),
    atMost: v.exactOptional(value),
    atLeast: v.exactOptional(value),
    more: v.exactOptional(v.picklist(['good', 'bad'], 'has to be good or bad')),
    means: v.exactOptional(text(400)),
    how: v.exactOptional(text(400)),
  }),
  v.check((told) => single(told, ['is', 'under', 'over']), 'has to have one of is, under and over'),
  v.check((told) => !('atMost' in told && 'atLeast' in told), 'has both atMost and atLeast'),
  v.transform(({ group, name, is, under, over, unit, atMost, atLeast, more, means, how }) => {
    const told: MeasurementTold = {
      group,
      name,
      measured:
        is === undefined ? (under === undefined ? { over: Number(over) } : { under }) : { is },
      unit: unit ?? null,
      budget: atMost === undefined ? (atLeast === undefined ? null : { atLeast }) : { atMost },
      isMoreGood: more === undefined ? null : more === 'good',
      means: means ?? null,
      how: how ?? null,
    }
    return told
  }),
  v.check(
    ({ budget, measured }) => budget === null || Budget.isOver(budget, measured) !== null,
    'has a bound that does not tell whether it is over its budget',
  ),
  v.check(
    ({ budget, isMoreGood }) =>
      budget === null || isMoreGood === null || 'atLeast' in budget === isMoreGood,
    'has a budget that says otherwise of more',
  ),
)

/** Of what one round told several times the middle one counts. */
const eachOnce = (all: readonly MeasurementTold[]): readonly MeasurementTold[] => {
  const byName = Map.groupBy(all, ({ group, name }) => JSON.stringify([group, name]))
  return [...byName.values()].flatMap((same) =>
    same.slice(-1).map((last) => ({
      ...last,
      measured: Measured.middle(same.map(({ measured }) => measured)),
    })),
  )
}

const NTH = 'has to be the number of a commit, counted from 1'

const round = v.pipe(
  fields({
    commit: v.pipe(v.string(A_COMMIT), v.regex(/^[\da-f]{7,64}$/, A_COMMIT)),
    committed: moment,
    at: moment,
    pushed: v.exactOptional(v.boolean('has to be true or false'), true),
    nth: v.exactOptional(wholeNumber(1, Number.MAX_SAFE_INTEGER, NTH)),
    speed: v.exactOptional(v.pipe(v.number(A_SPEED), v.finite(A_SPEED), v.gtValue(0, A_SPEED))),
    by: v.exactOptional(v.picklist(['workflow', 'hand'], 'has to be workflow or hand')),
    link: v.exactOptional(
      v.pipe(
        v.string(A_LINK),
        v.url(A_LINK),
        v.startsWith('https://', A_LINK),
        v.maxLength(500, A_LINK),
      ),
    ),
    measurements: v.pipe(
      listOf(measurement, MOST_MEASUREMENTS),
      v.minLength(1, 'has to hold something'),
      v.transform((all) => eachOnce(all)),
    ),
  }),
  v.transform(({ pushed, nth, speed, by, link, ...told }) => {
    const read: Round = {
      ...told,
      isPushed: pushed,
      nth: nth ?? null,
      speed: speed ?? null,
      by: by ?? null,
      link: link ?? null,
    }
    return read
  }),
)

const read = Reader.ofJson(
  v.pipe(
    v.unknown(),
    v.transform((sent): unknown => (Array.isArray(sent) ? sent : [sent])),
    listOf(round, MOST_ROUNDS),
    v.minLength(1, 'has to hold something'),
  ),
  () => true,
)

export const Round = {
  /** Reads one round, or a list of them. Their makers wrote it, so any part may be named. */
  read: (sent: string): Reading<readonly Round[]> => read(sent),
} as const
