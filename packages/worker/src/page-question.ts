import { Clock } from '@reflex/handover'
import { fields, Reader, shortText, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import { moment } from './moment.ts'

const DAY = 86_400_000

const read = Reader.by(
  fields({ since: v.exactOptional(moment), zone: v.exactOptional(shortText) }),
  () => true,
)

/** Since when a page tells, and in which time zone: docs/specs/004-interface-design/parts.md. */
export const PageQuestion = {
  of: (
    query: URLSearchParams,
    reader: { readonly now: number; readonly zone: string },
  ): Reading<{ readonly since: number; readonly zone: string }> => {
    const question = read(Object.fromEntries(query))
    if ('refused' in question) return question

    // Who says nothing is told of the last day, and nobody was away since tomorrow.
    const { since = reader.now - DAY, zone = reader.zone } = question.read
    return { read: { since: Math.min(since, reader.now), zone: Clock.zone(zone) } }
  },
} as const
