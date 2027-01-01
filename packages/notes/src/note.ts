import { fields, listOf, Reader } from '@reflex/reading'
import * as v from 'valibot'
import { blanked } from './blanked.ts'
import { Signal } from './signal.ts'

/** What a note can be besides what was done or found. */
const KINDS = ['lesson', 'idea', 'left', 'said'] as const
export type NoteKind = (typeof KINDS)[number]

const textOf = (most: number) => {
  const needs = `has to be a text of 1 to ${most} characters`
  return v.pipe(
    v.string(needs),
    v.trim(),
    v.minLength(1, needs),
    v.maxLength(most, needs),
    v.transform(blanked),
  )
}

const ID = 'has to be 8 to 64 letters, digits, dashes and underscores'
const A_MOMENT = 'has to be a moment like 2026-12-31T08:29:14Z'
const A_SIGNAL =
  'has to be a problem like 51, a version, or an address like reports/12, happened/build/end or measured/map'

const signal = v.pipe(
  v.string(A_SIGNAL),
  v.transform(Signal.read),
  v.custom<Signal>((read) => read !== null, A_SIGNAL),
)

const about = listOf(signal, 8)

/** The name of a field is the sender's own word, and it may be a slip. */
const mayName = (field: unknown): boolean =>
  typeof field === 'number' || /^[a-z]{1,20}$/.test(String(field))

const read = Reader.ofJson(
  fields({
    id: v.pipe(v.string(ID), v.regex(/^[\w-]{8,64}$/, ID)),
    says: textOf(4000),
    title: v.exactOptional(textOf(120)),
    kind: v.exactOptional(v.picklist(KINDS, `has to be one of ${KINDS.join(', ')}`)),
    about: v.optional(about, []),
    agent: v.exactOptional(textOf(80)),
    at: v.exactOptional(
      v.pipe(
        v.string(A_MOMENT),
        v.isoTimestamp(A_MOMENT),
        v.transform((at) => Date.parse(at)),
      ),
    ),
  }),
  mayName,
)

/** What an agent or a person wrote about their work: docs/specs/017-daybook/daybook.md, "A note". */
export type Note = Extract<ReturnType<typeof read>, { readonly read: unknown }>['read']

export const Note = {
  kinds: KINDS,

  read,

  /** The signals that somebody names later. */
  readAbout: Reader.ofJson(fields({ about: v.pipe(about, v.minLength(1, A_SIGNAL)) }), mayName),

  /** For how many messages it counts. */
  weight: 10,
} as const
