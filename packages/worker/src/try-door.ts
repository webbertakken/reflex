import { Ledger, type Sql } from '@reflex/ledger'
import { memory } from '@reflex/ledger/memory'
import { Strangers, type Noted } from '@reflex/strangers'
import { AgentAct } from './agent-act.ts'
import { Decision } from './decision.ts'
import { Door, type Inside, type PageFiles, type ProductInside } from './door.ts'

// A door with products in memory behind it, for the tests of the door.

export const now = Date.parse('2026-12-26T10:00:00Z')

export const vocabulary = { users: 'visits', steps: ['pull'], events: { page: { open: [] } } }
export const visit = { place: 'browser', version: '4.8.1', by: 'person', runs: 1 }

const files: PageFiles = {
  paths: {
    sentences: '/_/sentences.woff2',
    mono: '/_/mono.woff2',
    script: '/_/page.js',
    wayIn: '/_/way-in.js',
  },
  at: (path) =>
    path === '/_/page.js' ? { type: 'text/javascript', bytes: new Uint8Array([49]) } : null,
}

/** A product as the Worker sees it, on a database in memory. */
export const productOn = (sql: Sql, atHome: boolean): ProductInside => {
  const ledger = Ledger.open(sql, { atHome })

  return {
    publish: async (text) => ledger.publish(text, now),
    take: async (text) => ledger.kept()?.take(text, now) ?? null,
    keepMap: async (version, file, blocks) => {
      const kept = ledger.kept()
      kept?.keepMap(version, file, blocks, now)
      return kept && { kept: true }
    },
    logs: async (asked) => ledger.kept()?.logs(asked) ?? null,
    news: async (since) => ledger.kept()?.news(since, now, 4) ?? null,
    fact: async (fact) => ledger.kept()?.fact(fact, now) ?? null,
    find: async (words) => ledger.kept()?.find(words, now, 8) ?? null,
    whole: async () => ledger.kept()?.product(now, 12) ?? null,
    problem: async (number) => ledger.kept()?.whole(number, now) ?? null,
    queue: async () => ledger.kept()?.queue(now) ?? null,
    act: async (about, act) => {
      const kept = ledger.kept()
      return kept && AgentAct.carryOut(kept, about, act, now)
    },
    decide: async (decided) => {
      const kept = ledger.kept()
      return kept && Decision.carryOut(kept, decided, now)
    },
  }
}

type Setting = Partial<Pick<Inside, 'atHome' | 'key' | 'signIn' | 'siteKey' | 'framedBy'>> & {
  readonly broken?: Partial<ProductInside>
  /** Gives each product its database. */
  readonly database?: () => Sql
}

export const open = ({
  atHome = false,
  key = 'a key',
  signIn = null,
  siteKey = null,
  framedBy = [],
  broken = {},
  database = memory,
}: Setting = {}) => {
  const products = new Map<string, ProductInside>()
  const names: string[] = []
  const logged: Noted[] = []
  const clock = { now }
  const door = Door.of({
    atHome,
    key,
    signIn,
    siteKey,
    framedBy,
    strangers: Strangers.count(() => clock.now),
    guessers: Strangers.count(() => clock.now),
    product: (name) => {
      const known = products.get(name) ?? { ...productOn(database(), atHome), ...broken }
      products.set(name, known)
      return known
    },
    now: () => now,
    zone: 'Europe/Amsterdam',
    list: async () => names,
    isListed: async (name) => names.includes(name),
    files,
    enlist: async (name) => {
      names.push(name)
    },
    note: (noted) => {
      logged.push(noted)
    },
  })
  const host = atHome ? 'http://localhost:8787' : 'https://reflex.example'

  /** Asks something of the door, and gives the status and the words of its answer. */
  const ask = async (path: string, init?: RequestInit): Promise<[number, string]> => {
    const answer = await door(new Request(new URL(path, host), init))
    return [answer.status, await answer.text()]
  }
  const post = (body: unknown, headers: HeadersInit = {}) =>
    ask('/harbour', { method: 'POST', body: JSON.stringify(body), headers })
  const put = (body: unknown, headers: HeadersInit = { authorization: `Bearer ${key}` }) =>
    ask('/harbour', { method: 'PUT', body: JSON.stringify(body), headers })

  return { door, ask, post, put, logged, names, products, clock }
}
