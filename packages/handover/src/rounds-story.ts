import { Ledger } from '@reflex/ledger'
import { memory } from '@reflex/ledger/memory'
import type { Measured, MeasurementTold, Round } from '@reflex/measuring'
import { now } from './night.ts'

// What the makers of a made-up tram measured, for the tests of whatever tells of it.

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** A measurement with what it was in each of the last nights, or null for one in which nobody took it. */
export type Nightly = Partial<Omit<MeasurementTold, 'measured'>> & {
  readonly values: readonly (number | Measured | null)[]
}

const measuredIn = (value: number | Measured): Measured =>
  typeof value === 'number' ? { is: value } : value

/** The same as often as that. */
export const nights = <Value extends number | Measured | null>(
  many: number,
  value: Value,
): readonly Value[] => Array.from({ length: many }, () => value)

export const commitOf = (nightsAgo: number): string =>
  `${(1000 + nightsAgo).toString(16).padStart(4, '0')}aabbccdd`

/** A round of one of the last nights, of which 0 is the last, at a commit of the evening before. */
export const roundOf = (
  nightsAgo: number,
  measurements: readonly MeasurementTold[],
  more: Partial<Round> = {},
): Round => ({
  commit: commitOf(nightsAgo),
  committed: now - 12 * HOUR - nightsAgo * DAY,
  at: now - 5 * HOUR - nightsAgo * DAY,
  isPushed: true,
  nth: 4000 - 10 * nightsAgo,
  speed: 0.4,
  by: 'workflow',
  link: `https://github.com/mona/tram/actions/runs/${1000 + nightsAgo}`,
  measurements,
  ...more,
})

export const dragging = {
  group: 'Moving a stop',
  name: 'City map, whole',
  unit: 'ms',
  budget: { atMost: 50 },
  isMoreGood: null,
  means: 'The longest the page stands still while a stop is dragged.',
  how: 'yarn measure:map',
} as const satisfies Omit<MeasurementTold, 'measured'>

/** What Reflex keeps of a tram that measured these, all until last night. */
export const measuring = (
  all: readonly Nightly[],
  more: (nightsAgo: number) => Partial<Round> = () => ({}),
) => {
  const ledger = Ledger.open(memory(), { atHome: false })
  ledger.publish(JSON.stringify({ users: 'visits', events: {} }), 0)
  const kept = ledger.kept()
  if (kept === null) throw new Error('nothing is kept')

  const longest = Math.max(0, ...all.map(({ values }) => values.length))
  const rounds = Array.from({ length: longest }, (_, nth) => longest - 1 - nth).map((nightsAgo) => {
    const measurements = all.flatMap(({ values, ...told }) => {
      const value = values.at(-1 - nightsAgo) ?? null
      return value === null ? [] : [{ ...dragging, ...told, measured: measuredIn(value) }]
    })
    return roundOf(nightsAgo, measurements, more(nightsAgo))
  })
  kept.takeRounds(rounds, now)
  return kept
}
