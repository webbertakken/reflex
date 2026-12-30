import { fields, Reader, wholeNumber } from '@reflex/reading'
import * as v from 'valibot'

const NAME = 'has to be a name at GitHub'
const NUMBER = 'has to be a number of GitHub, such as 583231'
const ADDRESS = 'has to be an address with https'
const ENDS = 'has to be the name of an account, or of a project such as mona/harbour'
/** Of an account and a project in it, and what stands between them. */
const MOST_OF_A_NAME = 81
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

const AFTER = 'has to be a moment, or 0'
const wholeMoment = v.pipe(v.string(AFTER), v.regex(/^\d{1,15}$/, AFTER), v.transform(Number))

/** What somebody asks of their account, as a form tells it: docs/specs/014-accounts/accounts.md, "Its page". */
const read = Reader.by(
  v.variant(
    'does',
    [
      fields({ does: v.picklist(['key', 'replace a leaked key']), of, after: wholeMoment }),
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
      fields({
        does: v.picklist(['end', 'take back']),
        what: v.pipe(v.string(ENDS), v.trim(), v.maxLength(MOST_OF_A_NAME, ENDS)),
      }),
    ],
    'has to be key, replace a leaked key, end old keys, let in, expect no more, take out, listen, end or take back',
  ),
  () => true,
)

export type AccountAct = Extract<ReturnType<typeof read>, { readonly read: unknown }>['read']

export const AccountAct = {
  read: (form: string) => read(Object.fromEntries(new URLSearchParams(form))),
} as const
