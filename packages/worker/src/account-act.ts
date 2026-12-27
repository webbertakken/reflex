import { fields, Reader, wholeNumber } from '@reflex/reading'
import * as v from 'valibot'

const NAME = 'has to be a name at GitHub'
const NUMBER = 'has to be a number of GitHub, such as 583231'
const ADDRESS = 'has to be an address with https'
const of = v.picklist(['makers', 'sites'], 'has to be makers or sites')

/** What somebody may be called at GitHub, where one of a company ends in `_company`. */
export const nameAtGitHub = v.pipe(v.string(NAME), v.trim(), v.regex(/^[\da-z][\w-]{0,99}$/i, NAME))

/** Whoever somebody is there, for good. */
export const numberAtGitHub = wholeNumber(1, Number.MAX_SAFE_INTEGER, NUMBER)

/** Where a listener may be. One that holds a password would show that on the page. */
const isAddress = (text: string): boolean => {
  const address = URL.parse(text)
  return address?.protocol === 'https:' && `${address.username}${address.password}` === ''
}

/** What somebody asks of their account, as a form tells it: docs/specs/014-accounts/accounts.md, "Its page". */
const read = Reader.by(
  v.variant(
    'does',
    [
      fields({ does: v.literal('key'), of }),
      fields({ does: v.literal('end old keys'), of }),
      fields({ does: v.picklist(['let in', 'expect no more']), name: nameAtGitHub }),
      fields({
        does: v.literal('take out'),
        number: v.pipe(v.string(NUMBER), v.transform(Number), numberAtGitHub),
      }),
      fields({
        does: v.literal('listen'),
        address: v.pipe(
          v.string(ADDRESS),
          v.trim(),
          v.maxLength(500, 'has to be at most 500 characters'),
          v.check((address) => address === '' || isAddress(address), ADDRESS),
        ),
      }),
    ],
    'has to be key, end old keys, let in, expect no more, take out or listen',
  ),
  () => true,
)

export type AccountAct = Extract<ReturnType<typeof read>, { readonly read: unknown }>['read']

export const AccountAct = {
  read: (form: string) => read(Object.fromEntries(new URLSearchParams(form))),
} as const
