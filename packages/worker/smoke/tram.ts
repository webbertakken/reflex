import { Strangers, type Noted } from '@reflex/strangers'
import { SmallAddress, type SiteVocabulary } from '@webbertakken/reflex/site'
import type { Browser } from 'playwright-core'
import { onTestFinished } from 'vitest'
import { Reflex } from './reflex.ts'
import { Site } from './site.ts'

const HTML = { 'content-type': 'text/html; charset=utf-8' }
const SCRIPT = {
  'content-type': 'text/javascript; charset=utf-8',
  'access-control-allow-origin': '*',
}

declare global {
  interface Window {
    readonly opened: () => PerformanceEntryList
  }
}

/** What the makers do before the site comes out, with this in the environment of the tool. */
type HandOver = (env: Readonly<Record<string, string>>) => Promise<unknown>

export type Differs = {
  readonly handOver?: HandOver
  /** Whether other sites show it in a frame. */
  readonly isFramed?: boolean
  /** Whether its script comes from another host. */
  readonly isScriptElsewhere?: boolean
}

/** The site of a made-up tram company. */
export const Tram = {
  /** Starts it beside a hosted Reflex that it passes on to. Each of its pages runs this script. */
  start: async (
    vocabulary: SiteVocabulary,
    script = '',
    { handOver, isFramed = false, isScriptElsewhere = false }: Differs = {},
  ) => {
    const folder = await Reflex.newFolder()
    await Reflex.hostedIn(folder)
    const data = await Reflex.newFolder()
    const reflex = await Reflex.start(data, folder)
    onTestFinished(reflex.stop)
    const { keys, makers: headers } = await reflex.openAccount()
    const [status, why] = await reflex.ask('PUT', '/mona/tram', { body: vocabulary, headers })
    if (status !== 204) throw new Error(why)

    await handOver?.({ REFLEX_URL: reflex.address, REFLEX_KEY: keys.makers })

    const clock = { now: Date.now() }
    const logged: Noted[] = []
    const answered: number[] = []
    const small = SmallAddress.of(
      { reflex: `${reflex.address}/mona/tram`, key: keys.sites, isFramed },
      {
        fetch: (address, init) => fetch(address, init),
        now: () => clock.now,
        strangers: Strangers.count(() => clock.now),
        note: (noted) => logged.push(noted),
        patience: 5000,
      },
    )
    const files = await Site.start(async () => new Response(script, { headers: SCRIPT }))
    onTestFinished(files.stop)
    const main = isScriptElsewhere ? `${files.address}/tram/main.js` : '/main.js'

    const site = await Site.start(async (request, from) => {
      const { pathname } = new URL(request.url)
      if (pathname === '/reflex') {
        const answer = await small(request, from)
        answered.push(answer.status)
        return answer
      }
      if (pathname === '/main.js') return new Response(script, { headers: SCRIPT })
      const words = `<!doctype html><title>Tram</title><script type="module" crossorigin src="${main}"></script>`
      return new Response(words, { headers: HTML })
    })
    onTestFinished(site.stop)

    return {
      reflex,
      site,
      clock,
      logged,

      /** How the small address answered, each time that it did. */
      answered,

      /** Opens the site, or one that shows it, in a browser that was never there before. */
      visitedBy: async (browser: Browser, address = site.address) => {
        const context = await browser.newContext({ colorScheme: 'dark' })
        onTestFinished(() => context.close())
        // The clock of Playwright takes away how a page was opened, so that is put back.
        await context.addInitScript(() => {
          const real = performance
          Object.assign(window, { opened: () => real.getEntriesByType('navigation') })
        })
        await context.clock.install()
        await context.addInitScript(() => {
          performance.getEntriesByType = () => window.opened()
        })
        const page = await context.newPage()
        await page.goto(address)
        return { context, page }
      },

      /** What Reflex counted. It stops for that. */
      counted: async () => {
        await reflex.stop()
        const project = await Reflex.onlyOneIn(data, 'Project')
        const rows = (query: string) => project.prepare(query).all()
        const counted = {
          visits: { ...rows('SELECT person, test FROM runs ORDER BY began DESC LIMIT 1')[0] },
          visitors: Object.fromEntries(
            rows('SELECT word, sum(told) AS told FROM visitors GROUP BY word').map(
              ({ word, told }): [string, number] => [String(word), Number(told)],
            ),
          ),
          events: rows(
            'SELECT category, action, type, person FROM events ORDER BY category, action, type',
          ).map((row) => Object.values(row)),
          spots: rows('SELECT file, line, version, came FROM spots ORDER BY file').map((row) =>
            Object.values(row),
          ),
          pages: rows('SELECT page, came FROM seen_on ORDER BY page').map((row) =>
            Object.values(row),
          ),
          problems: rows('SELECT step, words FROM problems ORDER BY number').map((row) =>
            Object.values(row),
          ),
          unknown: rows(
            `SELECT step, file, (SELECT sum(came) FROM errors WHERE problem = number) AS errors
            FROM problems WHERE words = '' ORDER BY number`,
          ).map((row) => Object.values(row)),
        }
        project.close()
        return counted
      },
    }
  },
} as const
