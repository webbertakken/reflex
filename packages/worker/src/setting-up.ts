import { fields, listOf, Reader, wholeNumber } from '@reflex/reading'
import * as v from 'valibot'
import { nameAtGitHub, numberAtGitHub } from './account-act.ts'

const MANY = 'has to be a whole number, of at least 1'

const many = v.optional(wholeNumber(1, Number.MAX_SAFE_INTEGER, MANY))

/** What whoever runs this Reflex says of an account: docs/specs/014-accounts/accounts.md. */
export const SettingUp = {
  read: Reader.ofJson(
    fields({
      people: v.optional(
        listOf(
          fields({
            number: numberAtGitHub,
            name: nameAtGitHub,
          }),
          50,
        ),
      ),
      most: v.optional(fields({ projects: many, messages: many })),
      name: v.optional(v.string('has to be a text')),
    }),
    () => true,
  ),
} as const

export type SettingUp = Extract<
  ReturnType<typeof SettingUp.read>,
  { readonly read: unknown }
>['read']
