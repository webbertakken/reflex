import { boundsOfPages } from './bounds.ts'
import type { Inside } from './door.ts'
import { pageFiles } from './files.ts'
import { Questions } from './questions.ts'

/** What a page may do, which stays the same while this Worker runs. */
const boundsFor = boundsOfPages(pageFiles.paths)

/** What answers all but a message, with its pages, their typefaces and their scripts. */
export const withPages = (inside: Inside): Questions =>
  Questions.of({ ...inside, files: pageFiles, bounds: () => boundsFor(inside.framedBy) })
