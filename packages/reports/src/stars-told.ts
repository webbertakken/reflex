import { fields, Reader, wholeNumber } from '@reflex/reading'
import * as v from 'valibot'

const WORDS = 'has to be a text of at most 2000 characters'
const WHOSE = 'has to be the id of a reporter'

/** What a reporter says of an answer, as their project hands it over. */
export const StarsTold = {
  read: Reader.ofJson(
    fields({
      of: v.pipe(v.string(WHOSE), v.minLength(1, WHOSE)),
      given: wholeNumber(1, 5, 'has to be 1 to 5'),
      words: v.pipe(
        v.optional(v.nullable(v.pipe(v.string(WORDS), v.maxLength(2000, WORDS))), null),
        v.transform((words) => words?.trim() || null),
      ),
    }),
    (field) => field === 'of' || field === 'given' || field === 'words',
  ),
} as const
