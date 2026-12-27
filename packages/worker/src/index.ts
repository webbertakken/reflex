import { GitHub, People } from '@reflex/sign-in'
import { note, Strangers } from '@reflex/strangers'
import { Door } from './door.ts'
import type { Env } from './env.ts'
import { pageFiles } from './files.ts'
import { FramedBy } from './framed-by.ts'
import type { SignIn } from './way-in.ts'

/** What strangers sent within this minute. */
const strangers = Strangers.count(Date.now)

/** Who showed a session within this minute that is none. */
const guessers = Strangers.count(Date.now)

export { Product } from './product.ts'
export { Products } from './products.ts'
export { SignedIn } from './signed-in.ts'

/** Every product is on one list. */
const listIn = (env: Env) => env.PRODUCTS.getByName('all')

/** The products that were found on the list before. None is ever taken off it. */
const known = new Set<string>()

const isListed = async (name: string, env: Env): Promise<boolean> => {
  if (!known.has(name)) for (const one of await listIn(env).all()) known.add(one)
  return known.has(name)
}

/** Who may frame a page. A name that is no origin counts for nobody, and that is written down. */
const framedBy = (env: Env): readonly string[] => {
  const { origins, wrong } = FramedBy.read(env.REFLEX_FRAMED_BY)
  if (wrong.length > 0) {
    const what = 'REFLEX_FRAMED_BY takes whole origins with https, or with http on this machine'
    note({ level: 'warn', what, why: wrong.join(' ') })
  }
  return origins
}

/** How a person gets in. Without an app at GitHub nobody can, and only the key opens anything. */
const signIn = (env: Env): SignIn | null => {
  const { REFLEX_GITHUB_ID: id, REFLEX_GITHUB_SECRET: secret } = env
  if (!id || !secret) return null

  const { numbers, wrong } = People.read(env.REFLEX_PEOPLE)
  if (wrong.length > 0) {
    const what = 'REFLEX_PEOPLE takes the numbers of accounts at GitHub, and no names'
    note({ level: 'warn', what, why: wrong.join(' ') })
  }
  return {
    people: numbers,
    github: GitHub.as({ id, secret, ask: (address, init) => fetch(address, init) }),
    sessions: env.SIGNED_IN.getByName('browsers'),
  }
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => {
    const door = Door.of({
      atHome: env.AT_HOME === 'yes',
      key: env.REFLEX_KEY || null,
      signIn: signIn(env),
      siteKey: env.REFLEX_SITE_KEY || null,
      strangers,
      guessers,
      framedBy: framedBy(env),
      now: Date.now,
      zone: env.AT_HOME === 'yes' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC',
      list: () => listIn(env).all(),
      isListed: (name) => isListed(name, env),
      enlist: (name) => listIn(env).add(name),
      product: (name) => env.PRODUCT.getByName(name),
      files: pageFiles,
      note,
    })
    return door(request)
  },
}
