import { Clock, FindPage, type DaysOfPage, type FindAsked } from '@reflex/handover'
import { fields, Reader, shortText, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { moment } from './moment.ts'

const read = Reader.by(
  fields({
    since: v.exactOptional(moment),
    zone: v.exactOptional(shortText),
    find: v.exactOptional(v.pipe(v.string(), v.maxLength(200, 'has to be at most 200 characters'))),
    kind: v.exactOptional(
      v.picklist(FindPage.kinds, `has to be one of ${FindPage.kinds.join(', ')}`),
    ),
    in: v.exactOptional(shortText),
    /** The older ones of a list, which begin before this. */
    before: v.exactOptional(v.pipe(v.string(), v.regex(/^\d{1,15}$/, 'has to be a number'))),
    days: v.exactOptional(v.picklist(['1', '7', '30', '365'], 'has to be 1, 7, 30 or 365')),
    as: v.exactOptional(v.picklist(['text'], 'has to be text')),
  }),
  () => true,
)

/** The days that a page can be about. */
const DAYS = { 1: 1, 7: 7, 30: 30, 365: 365 } as const satisfies Record<DaysOfPage, DaysOfPage>

/** What a page is asked. */
export type Question = {
  readonly since: number
  readonly zone: string
  readonly asText: boolean
  readonly find: FindAsked | null
  /** How many days it is about, where it tells of days, or null when nobody says so. */
  readonly days: DaysOfPage | null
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
        find:
          question.read.find === undefined
            ? null
            : {
                words: question.read.find,
                kind: question.read.kind ?? null,
                project: question.read.in ?? null,
              },
        days: question.read.days === undefined ? null : DAYS[question.read.days],
      },
    }
  },
} as const
