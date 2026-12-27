import { fields, listOf, Reader, wholeNumber } from '@reflex/reading'
import * as v from 'valibot'

const NUMBER = 'has to be a number of GitHub, such as 583231'
const NAME = 'has to be a name at GitHub'
const MANY = 'has to be a whole number, of at least 1'

const many = v.optional(wholeNumber(1, Number.MAX_SAFE_INTEGER, MANY))

/** What whoever runs this Reflex says of an account: docs/specs/014-accounts/accounts.md. */
export const SettingUp = {
  read: Reader.ofJson(
    fields({
      people: v.optional(
        listOf(
          fields({
            number: wholeNumber(1, Number.MAX_SAFE_INTEGER, NUMBER),
            name: v.pipe(v.string(NAME), v.regex(/^[\da-z][\w-]{0,99}$/i, NAME)),
          }),
          50,
        ),
      ),
      most: v.optional(fields({ projects: many, messages: many })),
    }),
    () => true,
  ),
} as const

export type SettingUp = Extract<
  ReturnType<typeof SettingUp.read>,
  { readonly read: unknown }
>['read']
