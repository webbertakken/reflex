import type { LogPage } from '@reflex/ledger'
import { fields, Reader, shortText, wholeNumber } from '@reflex/reading'
import * as v from 'valibot'

const A_MOMENT = 'has to be a moment, such as 2026-12-26T10:00Z'

const moment = v.pipe(v.string(), v.transform(Date.parse), v.number(A_MOMENT))

const numberUpTo = (most: number, needs: string) =>
  v.pipe(v.string(), v.transform(Number), wholeNumber(1, most, needs))

const orNull = <const Schema extends v.GenericSchema>(schema: Schema) =>
  v.optional(v.nullable(schema), null)

/** Every field of a question comes as text, in an address. */
const question = fields({
  since: orNull(moment),
  until: orNull(moment),
  level: v.optional(
    v.picklist(['debug', 'info', 'warn', 'error'], 'has to be debug, info, warn or error'),
    'debug',
  ),
  from: orNull(shortText),
  words: orNull(v.pipe(shortText, v.minLength(3, 'has to be 3 characters or more'))),
  olderThan: orNull(numberUpTo(Number.MAX_SAFE_INTEGER, 'has to be the number that a page gave')),
  most: v.optional(numberUpTo(1000, 'has to be a whole number from 1 to 1,000'), '100'),
})

const read = Reader.by(question, () => true)

/** Log lines as an agent asks for them and reads them: docs/specs/011-logs/logs.md. */
export const LogText = {
  question: (query: URLSearchParams) => read(Object.fromEntries(query)),

  of: ({ lines, olderThan }: LogPage, query: URLSearchParams): string => {
    if (lines.length === 0) return 'No line is like that.\n'

    const older = new URLSearchParams([...query].filter(([name]) => name !== 'olderThan'))
    return [
      ...(olderThan === null ? [] : [`Older lines: ?${older}&olderThan=${olderThan}`]),
      ...lines.map(
        ({ at, level, from, line }) => `${new Date(at).toISOString()} ${level} ${from}: ${line}`,
      ),
      '',
    ].join('\n')
  },
} as const
