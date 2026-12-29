import { fields, listOf, Reader, shortText, type Reading } from '@reflex/reading'
import * as v from 'valibot'

const EDITORS = ['vscode', 'zed', 'webstorm'] as const
const USUAL = 'vscode'

/** What opens a file from an address of its own. */
export type Editor = (typeof EDITORS)[number]

const MOST = 1000
const A_FOLDER = 'has to be a whole path without a slash at its end, such as /home/ada/harbour'

/** What the makers say of what writes their lines: docs/specs/011-logs/logs.md, "Sources". */
export type SourcesTold = {
  /** The names of those that are there to stay. */
  readonly lasting: readonly string[]
  /** Where the code lies on their machine: each folder that holds a copy of it. */
  readonly folders: readonly string[]
  /** What opens it there. */
  readonly editor: Editor
}

const OURS: ReadonlySet<unknown> = new Set(['lasting', 'folders', 'editor'])

const read = Reader.ofJson(
  fields({
    lasting: v.optional(listOf(shortText, MOST), []),
    folders: v.optional(
      listOf(v.pipe(shortText, v.regex(/^(?:\/|[A-Z]:[\\/]).*[^\\/]$/i, A_FOLDER)), MOST),
      [],
    ),
    editor: v.optional(v.picklist(EDITORS, 'has to be vscode, zed or webstorm'), USUAL),
  }),
  (field) => typeof field === 'number' || OURS.has(field),
)

export const SourcesTold = {
  read: (text: string): Reading<SourcesTold> => read(text),

  editorIn: (text: string): Editor => EDITORS.find((one) => one === text) ?? USUAL,
} as const
