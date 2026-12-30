import {
  AroundOne,
  type AroundLookedAt,
  type FaultsLookedFor,
  type LineLookedAt,
  type LinesAsked,
  type LinesLookedFor,
} from '@reflex/handover'
import type { FieldAsked, WhichLine } from '@reflex/ledger'
import { Level } from '@reflex/lines'
import { fields, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { moment } from './moment.ts'

/** What may stand in an address more than once. */
const MANY = new Set(['level', 'from', 'not-from', 'field', 'not-field'])

/** What says which line of a fault is meant, and how much of what stands around it. */
const OF_ONE_LINE: ReadonlySet<string> = new Set([
  'line',
  'before',
  'after',
  'around',
  'earlier',
  'later',
])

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
const A_LINE = 'has to be the number of a line'
const HOW_MANY = `has to be a whole number from 1 to ${AroundOne.most}`

const aNumber = (needs: string) => orNull(numberUpTo(Number.MAX_SAFE_INTEGER, needs))
const howMany = (usual: number) => v.optional(numberUpTo(AroundOne.most, HOW_MANY), `${usual}`)

/** Every field of a question comes as text, in an address. */
const OF_ALL = {
  within: orNull(
    v.picklist(['15m', '1h', '24h', '7d', '30d'], 'has to be 15m, 1h, 24h, 7d or 30d'),
  ),
  since: orNull(moment),
  until: orNull(moment),
  level: levels,
  from: texts,
  'not-from': texts,
  words: orNull(v.pipe(shortText, v.minLength(3, 'has to be 3 characters or more'))),
}

const OF_FAULTS = {
  ...OF_ALL,
  order: v.optional(
    v.picklist(['last', 'most', 'newest'], 'has to be last, most or newest'),
    'last',
  ),
  all: orNull(v.literal('yes', 'has to be yes')),
}

const ofFaults = Reader.by(fields(OF_FAULTS), () => true)

const OF_LINES = { ...OF_ALL, field: fieldsAsked, 'not-field': fieldsAsked }

const ofLines = Reader.by(
  fields({
    ...OF_LINES,
    olderThan: aNumber(A_PAGE),
    newerThan: aNumber(A_PAGE),
    most: v.optional(numberUpTo(1000, 'has to be a whole number from 1 to 1,000'), '200'),
  }),
  () => true,
)

const sameOrEvery = v.picklist(['same', 'every'], 'has to be same or every')

const ofOneLine = Reader.by(
  fields({
    ...OF_LINES,
    around: v.optional(sameOrEvery, 'same'),
    earlier: howMany(AroundOne.few),
    later: howMany(AroundOne.few),
  }),
  () => true,
)

const ofOneFault = Reader.by(
  v.pipe(
    fields({
      ...OF_FAULTS,
      line: orNull(
        v.union(
          [v.literal('first'), numberUpTo(Number.MAX_SAFE_INTEGER, A_LINE)],
          `${A_LINE}, or first`,
        ),
      ),
      before: aNumber(A_LINE),
      after: aNumber(A_LINE),
      around: v.optional(sameOrEvery, 'same'),
      earlier: howMany(AroundOne.few),
      later: howMany(AroundOne.few),
    }),
    v.check(
      ({ line, before, after }) => [line, before, after].filter((one) => one !== null).length < 2,
      'has to ask for one of line, before and after',
    ),
  ),
  () => true,
)

const toldIn = (query: URLSearchParams): Readonly<Record<string, unknown>> =>
  Object.fromEntries(
    [...new Set(query.keys())].map((name) => [
      name,
      MANY.has(name) ? query.getAll(name) : query.get(name),
    ]),
  )

const asked = (told: readonly string[], isLeftOut: boolean): readonly FieldAsked[] =>
  told.map((one) => {
    const at = one.indexOf(':')
    return { name: one.slice(0, at), value: one.slice(at + 1), isLeftOut }
  })

type Told = {
  readonly level: readonly Level[]
  readonly 'not-from': readonly string[]
}

const inOurWords = <Of extends Told>({
  level,
  'not-from': notFrom,
  ...rest
}: Of): Omit<Of, keyof Told> & Pick<LinesAsked, 'levels' | 'notFrom'> => ({
  ...rest,
  levels: level,
  notFrom,
})

const whichOf = ({
  line,
  before,
  after,
}: {
  readonly line: number | 'first' | null
  readonly before: number | null
  readonly after: number | null
}): WhichLine => {
  if (before !== null) return { is: 'before', number: before }
  if (after !== null) return { is: 'after', number: after }
  if (line === null) return { is: 'latest' }
  return line === 'first' ? { is: line } : { is: 'this', number: line }
}

const ofLineIn = (query: URLSearchParams): LineLookedAt['query'] =>
  [...query].filter(([name]) => OF_ONE_LINE.has(name))

export const LinesQuestion = {
  /** What an address asks of the page of errors. */
  ofFaults: (query: URLSearchParams): Reading<FaultsLookedFor> => {
    const reading = ofFaults(toldIn(query))
    if ('refused' in reading) return reading

    const { all, ...rest } = inOurWords(reading.read)
    return { read: { ...rest, withAll: all !== null } }
  },

  /** What it asks of the page of one fault. */
  ofOneFault: (
    query: URLSearchParams,
  ): Reading<{ readonly asked: FaultsLookedFor; readonly looked: LineLookedAt }> => {
    const reading = ofOneFault(toldIn(query))
    if ('refused' in reading) return reading

    const { all, line, before, after, around, earlier, later, ...rest } = inOurWords(reading.read)
    return {
      read: {
        asked: { ...rest, withAll: all !== null },
        looked: {
          which: whichOf({ line, before, after }),
          around,
          earlier,
          later,
          query: ofLineIn(query),
        },
      },
    }
  },

  /** What of an address asks which faults the list has, from which somebody came to one. */
  ofItsList: (query: URLSearchParams): LineLookedAt['query'] =>
    [...query].filter(([name]) => !OF_ONE_LINE.has(name)),

  /** What it asks of the page of one line. */
  ofOneLine: (query: URLSearchParams): Reading<AroundLookedAt> => {
    const reading = ofOneLine(toldIn(query))
    if ('refused' in reading) return reading

    const { around: which, earlier, later } = reading.read
    return { read: { around: which, earlier, later, query: ofLineIn(query) } }
  },

  /** What it asks of the lines themselves. */
  ofLines: (query: URLSearchParams): Reading<LinesLookedFor> => {
    const reading = ofLines(toldIn(query))
    if ('refused' in reading) return reading

    const { field, 'not-field': notField, ...rest } = inOurWords(reading.read)
    return { read: { ...rest, fields: [...asked(field, false), ...asked(notField, true)] } }
  },
} as const
