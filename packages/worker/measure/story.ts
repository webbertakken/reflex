/** A project with a rich vocabulary, and the messages that it tells. All of it is made up. */

const HOUR = 3_600_000

const many = <T>(count: number, one: (nth: number) => T): T[] =>
  Array.from({ length: count }, (_, nth) => one(nth))

const words = many(300, (nth) => `can't load [file] in part ${nth}`)
const steps = many(200, (nth) => `/page/${nth}`)

export const vocabulary = {
  users: 'visitors',
  events: Object.fromEntries(
    many(25, (part) => [`part-${part}`, { open: many(10, (nth) => `view-${nth}`), close: [] }]),
  ),
  steps,
  platforms: ['safari', 'chrome', 'ubuntu'],
  ways: { terminal: 200, action: 1000 },
  sentences: words.map((each) => ({
    words: each,
    owner: 'project',
    repair: 'a file that is gone',
  })),
}

/** Always the same numbers, so that two measurements tell the same story. */
export const lots = (seed: number) => () => {
  seed = (seed * 48_271) % 2_147_483_647
  return seed / 2_147_483_647
}

const event = (nth: number) => [`part-${nth % 25}`, 'open', `view-${nth % 10}`]

export const errorIn = (nth: number) => ({
  step: steps[nth % steps.length],
  words: words[nth % words.length],
  on: { safari: '26.1' },
})

const day = (now: number) => new Date(now).toISOString().slice(0, 10)

/** A visit to a site, as its first message tells it. */
export const visit = (version: string, now: number, nth: number, tells = ['Day.Returning']) => ({
  place: 'browser',
  version,
  by: 'person',
  runs: 1,
  events: [event(nth)],
  visitor: { day: day(now), tells },
})

/** What the same visit tells later. */
export const later = (version: string, nth: number) => ({
  place: 'browser',
  version,
  by: 'person',
  events: [event(nth), event(nth + 1)],
})

/** A run of a tool, by one repository. */
export const run = (version: string, number: number, folders: number[] = []) => ({
  place: 'machine',
  version,
  by: 'pipeline',
  runs: 1,
  events: [event(1)],
  repository: { number, way: 'action', folders },
})

/** Thirty days of a site: five versions a day, of which visits still use the last three. */
export function* aMonth(until: number, messages: number) {
  const draw = lots(20_261_226)
  const span = 30 * 24 * HOUR
  for (let nth = 0; nth < messages; nth++) {
    const now = until - span + Math.floor((span * nth) / messages)
    const newest = Math.floor((now - until + span) / (24 * HOUR) / 0.2)
    const version = `4.${newest - Math.floor(draw() * 3) + 3}.0`
    const errors = draw() < 0.02 ? [errorIn(Math.floor(draw() ** 3 * 60))] : []
    const told = nth % 3 === 0 ? visit(version, now, nth) : later(version, nth)
    yield { text: JSON.stringify({ ...told, errors }), now }
  }
}
