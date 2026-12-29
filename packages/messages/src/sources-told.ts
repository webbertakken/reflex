import { fields, listOf, Reader, shortText, type Reading } from '@reflex/reading'
import * as v from 'valibot'

const MOST = 1000
const A_FOLDER = 'has to be a whole path without a slash at its end, such as /home/ada/harbour'

/** What the makers say of what writes their lines: docs/specs/011-logs/logs.md, "Sources". */
export type SourcesTold = {
  /** The names of those that are there to stay. */
  readonly lasting: readonly string[]
  /** Where the code lies on their machine. */
  readonly folder: string | null
}

const read = Reader.ofJson(
  fields({
    lasting: v.optional(listOf(shortText, MOST), []),
    folder: v.optional(
      v.nullable(v.pipe(shortText, v.regex(/^(?:\/|[A-Z]:[\\/]).*[^\\/]$/i, A_FOLDER))),
      null,
    ),
  }),
  (field) => typeof field === 'number' || field === 'lasting' || field === 'folder',
)

export const SourcesTold = {
  read: (text: string): Reading<SourcesTold> => read(text),
} as const
