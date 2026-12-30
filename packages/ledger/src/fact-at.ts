import { Period, type ProjectEvent } from '@reflex/counting'

/** What is told of a problem, and what of a project in a month, a week or a day. */
const NAMES = {
  problem: ['errors', 'versions', 'rate', 'runs', 'expected', 'after-repair'],
  period: ['used', 'new', 'came-back', 'three-months', 'folders'],
} as const

export type FactOfProblem = {
  readonly problem: number
  readonly name: (typeof NAMES)['problem'][number]
}

/** How many lines a fault has. Its address is that of the fault: docs/specs/011-logs/faults.md. */
export type FactOfFault = { readonly fault: number; readonly name: 'lines' }

/** What the makers measure, by its address: docs/specs/015-measurements/measurements.md. */
export type FactOfMeasurement = { readonly measurement: string; readonly name: 'measured' }

type OfUse = {
  readonly name: (typeof NAMES)['period'][number]
  /** Of who used it, or of their folders, those of one way in alone. */
  readonly way?: string
}

type OfEvent = { readonly name: 'happened'; readonly event: ProjectEvent }

export type FactOfUse = Period & OfUse

export type FactOfEvent = Period & OfEvent

/** What Reflex counted, which a page tells as a number. */
export type FactCounted = FactOfProblem | FactOfFault | FactOfUse | FactOfEvent

/** A fact of a project that can be asked after: docs/specs/004-interface-design/parts.md, "A fact". */
export type FactAt = FactCounted | FactOfMeasurement

/** What is told of a month alone. */
const MONTHLY: ReadonlySet<string> = new Set(['three-months', 'folders'])

/** What is told of each way in as well. */
const BY_WAY: ReadonlySet<string> = new Set(['used', 'folders'])

/** Behind this lie the faults of a project. */
export const FAULTS = 'errors'

/** Behind this lies what is measured of it. */
const MEASURED = 'measured'

const PROBLEM = /^[1-9]\d{0,14}$/

const nameIn = <const Name extends string>(names: readonly Name[], name: string): Name | null =>
  names.find((one) => one === name) ?? null

/** The words of an address, or null when one of them was not written as they are. */
const wordsIn = (address: string): readonly string[] | null => {
  try {
    return address.split('/').map(decodeURIComponent)
  } catch {
    return null
  }
}

const ofUse = (period: Period, said: string, [way, ...more]: readonly string[]): FactAt | null => {
  const name = nameIn(NAMES.period, said)
  if (name === null || more.length > 0) return null
  // Repositories are counted by the month, and nobody comes for the third month in a row in a week.
  if ((way !== undefined || MONTHLY.has(name)) && !('month' in period)) return null
  if (way === undefined) return { ...period, name }
  return way !== '' && BY_WAY.has(name) ? { ...period, name, way } : null
}

const ofEvent = (period: Period, words: readonly string[]): FactAt | null => {
  const [category, action, type, ...more] = words
  if (category === undefined || action === undefined || more.length > 0) return null
  const event =
    type === undefined ? ([category, action] as const) : ([category, action, type] as const)
  return { ...period, name: 'happened', event }
}

export const FactAt = {
  words: wordsIn,

  /** Null for what is the address of no fact: docs/specs/004-interface-design/parts.md, "A fact". */
  read: (address: string): FactAt | null => {
    const [within = '', said = '', ...more] = wordsIn(address) ?? []
    if (PROBLEM.test(within)) {
      const name = more.length > 0 ? null : nameIn(NAMES.problem, said)
      return name && { problem: Number(within), name }
    }

    if (within === FAULTS) {
      return PROBLEM.test(said) && more.length === 0 ? { fault: Number(said), name: 'lines' } : null
    }

    if (within === MEASURED) {
      return said !== '' && more.length === 0 ? { measurement: said, name: 'measured' } : null
    }

    const period = Period.fromText(within)
    if (period === null) return null
    return said === 'happened' ? ofEvent(period, more) : ofUse(period, said, more)
  },

  address: (fact: FactAt): string => {
    if ('measurement' in fact) return `${MEASURED}/${encodeURIComponent(fact.measurement)}`
    const whose = 'problem' in fact ? fact.problem : 'fault' in fact ? FAULTS : Period.toText(fact)
    return `${whose}/${FactAt.behind(fact)}`
  },

  /** What stands in its address behind the problem, the faults or the time, as in `used/terminal`. */
  behind: (fact: OfUse | OfEvent | FactOfProblem | FactOfFault): string => {
    if ('fault' in fact) return `${fact.fault}`
    const more = 'event' in fact ? fact.event : 'way' in fact ? [fact.way] : []
    const words = [fact.name, ...more].filter((word) => word !== undefined)
    return words.map(encodeURIComponent).join('/')
  },
} as const
