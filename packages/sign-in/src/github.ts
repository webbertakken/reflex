import { Reader, type Reading } from '@reflex/reading'
import * as v from 'valibot'
import type { Attempt } from './attempt.ts'
import { digestOf } from './random.ts'

/** Who somebody is at GitHub. The number stays with an account, and its name does not. */
export type Account = { readonly number: number; readonly name: string }

const WAITS_FOR = 10_000

const text = v.string('has to be a text')
const mayName = (field: unknown): boolean => typeof field === 'string'

/** What GitHub calls an error by, and never a sentence that somebody else put there. */
const WORD = /^[a-z_]{1,60}$/

/** GitHub answers 200 as well when it refuses, with one of its own words for why. */
const readToken = Reader.ofJson(
  v.object(
    {
      access_token: v.optional(text),
      error: v.optional(v.pipe(text, v.regex(WORD, 'has to be a word of GitHub'))),
    },
    'has to be there',
  ),
  mayName,
)
const readAccount = Reader.ofJson(
  v.object(
    {
      id: v.pipe(v.number('has to be a number'), v.safeInteger('has to be a whole number')),
      login: v.pipe(text, v.regex(/^[\w-]{1,100}$/, 'has to be a name')),
    },
    'has to be there',
  ),
  mayName,
)

const inBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCodePoint(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

type App = {
  readonly id: string
  readonly secret: string
  readonly ask: (address: string, init: RequestInit) => Promise<Response>
}

/** What an app of GitHub is asked: docs/specs/013-signing-in/signing-in.md, "What GitHub is asked". */
export const GitHub = {
  /** Why somebody was sent back without a code, or null when they said no themselves. */
  refusalIn: (error: string | null): string | null => {
    if (error === 'access_denied') return null
    return error !== null && WORD.test(error) ? error : 'it sent somebody back without a word'
  },

  as: ({ id, secret, ask }: App) => {
    /** The words of an answer, or why there are none. */
    const wordsOf = async (address: string, init: RequestInit): Promise<Reading<string>> => {
      try {
        const answer = await ask(address, { ...init, signal: AbortSignal.timeout(WAITS_FOR) })
        const words = await answer.text()
        return answer.ok ? { read: words } : { refused: `it answered with ${answer.status}` }
      } catch {
        return { refused: 'it did not answer' }
      }
    }

    return {
      /** Where somebody says that Reflex may know who they are. */
      addressFor: async (
        { state, verifier }: Attempt,
        { back, isOther }: { readonly back: string; readonly isOther: boolean },
      ): Promise<string> => {
        const asked = new URLSearchParams({
          client_id: id,
          redirect_uri: back,
          state,
          code_challenge: inBase64Url(await digestOf(verifier)),
          code_challenge_method: 'S256',
          ...(isOther && { prompt: 'select_account' }),
        })
        return `https://github.com/login/oauth/authorize?${asked}`
      },

      /** Who came back with this code. What GitHub gives for it is used here once, and kept nowhere. */
      whoIs: async (code: string, verifier: string, back: string): Promise<Reading<Account>> => {
        const given = await wordsOf('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: { accept: 'application/json' },
          body: new URLSearchParams({
            client_id: id,
            client_secret: secret,
            code,
            code_verifier: verifier,
            redirect_uri: back,
          }),
        })
        const token = 'refused' in given ? given : readToken(given.read)
        if ('refused' in token) return token
        const { access_token: shown, error = 'it gave nothing to ask with' } = token.read
        if (shown === undefined) return { refused: error }

        const said = await wordsOf('https://api.github.com/user', {
          headers: {
            accept: 'application/vnd.github+json',
            authorization: `Bearer ${shown}`,
            // GitHub refuses whoever does not say what it is.
            'user-agent': 'reflex',
          },
        })
        const account = 'refused' in said ? said : readAccount(said.read)
        if ('refused' in account) return account
        return { read: { number: account.read.id, name: account.read.login } }
      },
    }
  },
} as const
