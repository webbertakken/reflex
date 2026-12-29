import type { SpanOfDays } from '@reflex/counting'
import { Clock } from '@reflex/handover'
import { fields, Reader, shortText, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { moment } from './moment.ts'

const read = Reader.by(
  fields({
    since: v.exactOptional(moment),
    zone: v.exactOptional(shortText),
    find: v.exactOptional(v.pipe(v.string(), v.maxLength(200, 'has to be at most 200 characters'))),
    days: v.exactOptional(v.picklist(['1', '7', '30'], 'has to be 1, 7 or 30')),
    as: v.exactOptional(v.picklist(['text'], 'has to be text')),
  }),
  () => true,
)

/** The days that a page can be about, and those that it is about at first. */
const DAYS = { 1: 1, 7: 7, 30: 30 } as const satisfies Record<SpanOfDays, SpanOfDays>
const AT_FIRST = 7

/** What a page is asked. */
export type Question = {
  readonly since: number
  readonly zone: string
  readonly asText: boolean
  readonly find: string | null
  /** How many days it is about, where it tells of days. */
  readonly days: SpanOfDays
}

/** Since when a page tells, and in which time zone: docs/specs/004-interface-design/parts.md. */
export const PageQuestion = {
  of: (
    query: URLSearchParams,
    reader: { readonly now: number; readonly zone: string; readonly since: number },
  ): Reading<Question> => {
    const question = read(Object.fromEntries(query))
    if ('refused' in question) return question

    // Nobody was away since tomorrow.
    const { since = reader.since, zone = reader.zone } = question.read
    return {
      read: {
        since: Math.min(since, reader.now),
        zone: Clock.zone(zone),
        asText: question.read.as === 'text',
        find: question.read.find ?? null,
        days: DAYS[question.read.days ?? AT_FIRST],
      },
    }
  },
} as const
