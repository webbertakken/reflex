import { Door } from './door.ts'
import type { Env } from './env.ts'
import { pageFiles } from './files.ts'
import { note } from './note.ts'
import { PerMinute } from './per-minute.ts'

/** What strangers sent within this minute. */
const strangers = PerMinute.count(Date.now)

export { Product } from './product.ts'
export { Products } from './products.ts'

/** Every product is on one list. */
const listIn = (env: Env) => env.PRODUCTS.getByName('all')

/** The products that were found on the list before. None is ever taken off it. */
const known = new Set<string>()

const isListed = async (name: string, env: Env): Promise<boolean> => {
  if (!known.has(name)) for (const one of await listIn(env).all()) known.add(one)
  return known.has(name)
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => {
    const door = Door.of({
      atHome: env.AT_HOME === 'yes',
      key: env.REFLEX_KEY || null,
      siteKey: env.REFLEX_SITE_KEY || null,
      strangers,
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
