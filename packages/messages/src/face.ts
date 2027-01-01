import { fields, Reader, type Reading } from '@reflex/reading'
import * as v from 'valibot'

/** What people know a project by: docs/specs/010-places/face.md. */
export type Face = {
  readonly name: string
  /** As a page shows it, in an address of its own: `data:image/png;base64,…`. */
  readonly picture: string | null
}

const KILOBYTE = 1024
const MOST_LETTERS = 40
const MOST_OF_A_PICTURE = 8 * KILOBYTE

const A_NAME = `has to be a name of at most ${MOST_LETTERS} letters, on one line`
const A_PICTURE =
  'has to be an SVG or a PNG, as data:image/svg+xml;base64,… or data:image/png;base64,…'
const TOO_LARGE = `has to be at most ${MOST_OF_A_PICTURE / KILOBYTE} KB`

const DATA = /^data:image\/(?<kind>png|svg\+xml);base64,(?<bytes>[A-Za-z0-9+/]+={0,2})$/

/**
 * How each of them begins. An SVG may have its declaration and what its makers wrote before it. A
 * comment ends at its first `-->` and nowhere else, or a row of them could be read in so many ways
 * that it never ends.
 */
const AN_SVG = /^(?:\s|<\?xml[^>]*\?>|<!--(?:(?!-->)[^])*-->|<!DOCTYPE svg[^>]*>)*<svg[\s>]/
const BEGINS = {
  png: (bytes: string): boolean => bytes.startsWith('\u0089PNG\r\n\u001A\n'),
  'svg+xml': (bytes: string): boolean => AN_SVG.test(bytes),
} as const

/** Each byte as one letter, or null of what is no base64. */
const bytesIn = (words: string): string | null => {
  try {
    return atob(words)
  } catch {
    return null
  }
}

const isPicture = (sent: string): boolean => {
  const { kind, bytes = '' } = DATA.exec(sent)?.groups ?? {}
  if (kind !== 'png' && kind !== 'svg+xml') return false
  return BEGINS[kind](bytesIn(bytes) ?? '')
}

/** Four letters of base64 are three bytes. */
const mostOf = (bytes: number): number =>
  'data:image/svg+xml;base64,'.length + Math.ceil(bytes / 3) * 4

const read = Reader.ofJson(
  fields({
    name: v.pipe(
      v.string(A_NAME),
      v.trim(),
      v.minLength(1, A_NAME),
      v.maxLength(MOST_LETTERS, A_NAME),
      v.regex(/^\P{C}+$/u, A_NAME),
    ),
    picture: v.optional(
      v.nullable(
        v.pipe(
          v.string(A_PICTURE),
          v.maxLength(mostOf(MOST_OF_A_PICTURE), TOO_LARGE),
          v.check(isPicture, A_PICTURE),
        ),
      ),
      null,
    ),
  }),
  (field) => field === 'name' || field === 'picture',
)

export const Face = {
  read: (text: string): Reading<Face> => read(text),
} as const
