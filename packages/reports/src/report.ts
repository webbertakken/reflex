import { fields, listOf, Reader, shortText } from '@reflex/reading'
import * as v from 'valibot'
import { sentPicture } from './picture.ts'

const textOf = (from: number, most: number) => {
  const needs = `has to be a text of ${from > 0 ? `${from} to` : 'at most'} ${most} characters`
  return v.pipe(v.string(needs), v.minLength(from, needs), v.maxLength(most, needs))
}

const orNull = <const Schema extends v.GenericSchema>(schema: Schema) =>
  v.optional(v.nullable(schema), null)

const ID = 'has to be 8 to 64 letters, digits and dashes'
const A_ROW = 'has to be a name and a value'
const A_MOMENT = 'has to be a moment like 2026-12-31T08:29:14Z'

const picture = fields({
  data: sentPicture,
  source: v.picklist(['captured', 'uploaded'], 'has to be captured or uploaded'),
})

const read = Reader.ofJson(
  fields({
    id: v.pipe(v.string(ID), v.regex(/^[\w-]{8,64}$/, ID)),
    kind: v.picklist(['bug', 'idea'], 'has to be bug or idea'),
    title: v.pipe(shortText, v.regex(/\S/, 'has to be 1 to 200 characters')),
    details: orNull(textOf(0, 5000)),
    reporter: fields({
      id: textOf(1, 128),
      name: textOf(1, 100),
      kind: v.picklist(['account', 'guest', 'anonymous'], 'has to be account, guest or anonymous'),
    }),
    version: orNull(textOf(0, 64)),
    page: orNull(textOf(0, 1000)),
    context: v.optional(listOf(v.strictTuple([textOf(1, 40), textOf(0, 500)], A_ROW), 40), []),
    errors: v.optional(
      listOf(
        fields({
          at: v.pipe(v.string(A_MOMENT), v.isoTimestamp(A_MOMENT)),
          said: textOf(0, 1000),
        }),
        20,
      ),
      [],
    ),
    picture: v.pipe(
      orNull(picture),
      v.transform((sent) => sent && { ...sent.data, source: sent.source }),
    ),
  }),
  (field) => typeof field === 'number' || /^[a-z]{1,20}$/.test(String(field)),
)

/** What somebody who uses a project tells its makers: docs/specs/016-reports/reports.md, "What a report holds". */
export type Report = Extract<ReturnType<typeof read>, { readonly read: unknown }>['read']

export type Reporter = Report['reporter']
export type ReporterKind = Reporter['kind']
export type Context = Report['context']
/** A picture, and whether the page took it of itself or its reporter chose it. */
export type PictureTold = NonNullable<Report['picture']>

/** How many reports of one reporter come in a day. Somebody who signed in is known, and nobody else is. */
const MOST_IN_A_DAY: Readonly<Record<ReporterKind, number>> = {
  account: 200,
  guest: 20,
  anonymous: 20,
}

export const Report = {
  read,

  /** What the best of them earns. */
  mostPoints: 3,

  mostInADay: (kind: ReporterKind): number => MOST_IN_A_DAY[kind],

  /** For how many messages it counts, for a picture takes more room than a thousand of those. */
  weight: ({ picture: its }: { readonly picture: object | null }): number =>
    its === null ? 10 : 100,
} as const
