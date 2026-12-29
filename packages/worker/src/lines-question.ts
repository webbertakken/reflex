import type { Chosen, FaultOrder, FieldAsked } from '@reflex/ledger'
import { Level } from '@reflex/lines'
import { fields, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { moment } from './moment.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** How long the time is that somebody asks for by a word, and in how many columns it is shown. */
export const WITHIN = {
  '15m': { long: 15 * MINUTE, columns: 15 },
  '1h': { long: HOUR, columns: 60 },
  '24h': { long: DAY, columns: 96 },
  '7d': { long: 7 * DAY, columns: 84 },
  '30d': { long: 30 * DAY, columns: 90 },
} as const

export type Within = keyof typeof WITHIN

/** All that can be asked of lines and of faults, as it stands in an address. */
export type LinesQuestion = Chosen & {
  readonly within: Within | null
  readonly since: number | null
  readonly until: number | null
  readonly words: string | null
  readonly fields: readonly FieldAsked[]
  readonly order: FaultOrder
  readonly withAll: boolean
  readonly olderThan: number | null
  readonly newerThan: number | null
  readonly most: number
}

/** What may stand in an address more than once. */
const MANY = new Set(['level', 'from', 'not-from', 'field', 'not-field'])

const numberUpTo = (most: number, needs: string) =>
  v.pipe(v.string(), v.transform(Number), wholeNumber(1, most, needs))

const orNull = <const Schema extends v.GenericSchema>(schema: Schema) =>
  v.optional(v.nullable(schema), null)

const texts = v.optional(v.array(shortText), [])

const A_LEVEL = 'has to be debug, info, warn or error, with a comma between them'
const levels = v.pipe(
  v.optional(v.array(v.string()), []),
  v.transform((words) => words.flatMap((word) => word.split(','))),
  v.array(v.picklist(Level.all, A_LEVEL)),
)

const FIELD = /^(?<name>[^:]+):(?<value>.*)$/s
const fieldsAsked = v.optional(
  v.array(v.pipe(v.string(), v.regex(FIELD, 'has to be a name and a value, such as ship:Ada'))),
  [],
)

const A_PAGE = 'has to be the number that a page gave'

/** Every field of a question comes as text, in an address. */
const question = fields({
  within: orNull(
    v.picklist(['15m', '1h', '24h', '7d', '30d'], 'has to be 15m, 1h, 24h, 7d or 30d'),
  ),
  since: orNull(moment),
  until: orNull(moment),
  level: levels,
  from: texts,
  'not-from': texts,
  words: orNull(v.pipe(shortText, v.minLength(3, 'has to be 3 characters or more'))),
  field: fieldsAsked,
  'not-field': fieldsAsked,
  order: v.optional(
    v.picklist(['last', 'most', 'newest'], 'has to be last, most or newest'),
    'last',
  ),
  all: orNull(v.literal('yes', 'has to be yes')),
  olderThan: orNull(numberUpTo(Number.MAX_SAFE_INTEGER, A_PAGE)),
  newerThan: orNull(numberUpTo(Number.MAX_SAFE_INTEGER, A_PAGE)),
  most: v.optional(numberUpTo(1000, 'has to be a whole number from 1 to 1,000'), '200'),
})

const read = Reader.by(question, () => true)

const asked = (told: readonly string[], isLeftOut: boolean): readonly FieldAsked[] =>
  told.map((one) => {
    const at = one.indexOf(':')
    return { name: one.slice(0, at), value: one.slice(at + 1), isLeftOut }
  })

export const LinesQuestion = {
  read: (query: URLSearchParams): Reading<LinesQuestion> => {
    const told = [...new Set(query.keys())].map((name) => [
      name,
      MANY.has(name) ? query.getAll(name) : query.get(name),
    ])
    const reading = read(Object.fromEntries(told))
    if ('refused' in reading) return reading

    const { level, 'not-from': notFrom, field, 'not-field': notField, all, ...rest } = reading.read
    return {
      read: {
        ...rest,
        levels: level,
        notFrom,
        fields: [...asked(field, false), ...asked(notField, true)],
        withAll: all !== null,
      },
    }
  },
} as const
