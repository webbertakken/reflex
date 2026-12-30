import type { ProjectEvent } from '@reflex/counting'
import type { HappenedThere, LastHours } from '@reflex/ledger'
import { BLANK, Called, type NameOfEvents } from '@reflex/messages'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { addressOf } from './happenings.ts'

const HOUR = 3_600_000
const HOURS = 24

/** The clock has a mark every so many hours. */
const EVERY = 6

/** So many have a row, and so many that did not come are named. */
const MOST = { rows: 5, spared: 4 } as const

/** Something of which its makers say that more of it is bad, by the hour. */
export type BadHours = {
  readonly name: string
  readonly means: string
  readonly count: number
  readonly hours: readonly number[]
  /** Its address behind that of the page of what happens, or null of several events together. */
  readonly at: string | null
  /** As in `The most between 03:00 and 04:00`. */
  readonly when: string
}

/** The last 24 hours on one clock: what should not have happened, and what came out meanwhile. */
export type WentBadly = {
  /** The most frequent first. */
  readonly rows: readonly BadHours[]
  /** Those that have no room, as in `Orphans: 3, Lent and lost: 1`, or null when these are all. */
  readonly more: string | null
  /** Those that did not come, as in `Quota reached, Could not start and 7 others`, or null when each did. */
  readonly spared: string | null
  /** How far on the clock each version came out, from 0 to 1. */
  readonly versions: readonly number[]
  /** As in `The last one at 21:22`, or null when none did. */
  readonly lastVersion: string | null
  /** What stands along the clock: every six hours, as in `23:00`. */
  readonly marks: readonly string[]
}

type Told = Pick<BadHours, 'count' | 'hours'> & {
  readonly its: NameOfEvents
  readonly events: readonly ProjectEvent[]
  readonly keys: ReadonlySet<string>
  /** Whether it only says how long something took. */
  readonly isOfTimings: boolean
}

const sumOf = (counts: readonly number[]): number => counts.reduce((sum, one) => sum + one, 0)

/** Whether it is one type of what another name is for, as `Orphans: Crane` is of `Orphans`. */
const isTypeOf = ({ its: { name } }: Told, { its: other }: Told): boolean =>
  name !== other.name && name.startsWith(other.name)

const isForEveryType = ({ its: { events } }: Told): boolean =>
  events.some(({ length }) => length < 3)

/** Whether another name counts the same things, and more of them or in better words. */
const isSaidBy = (one: Told, other: Told): boolean => {
  const isWithin = one.keys.isSubsetOf(other.keys)
  if (one.count !== other.count) return isWithin && one.count < other.count
  // Of two that count the same, the narrower one says better what it was.
  return (
    other.keys.isSubsetOf(one.keys) &&
    (!isWithin || (isForEveryType(one) && !isForEveryType(other)))
  )
}

/** As in `Quota reached, Could not start and 7 others`. */
const someOf = (names: readonly string[]): string => {
  const [shown, others] = [names.slice(0, MOST.spared), names.length - MOST.spared]
  return `${shown.join(', ')}${others > 0 ? ` and ${Count.of(others, 'other')}` : ''}`
}

const shownOf = ({ its, events, count, hours }: Told, from: number, clock: Clock): BadHours => {
  const [only, ...others] = events
  const worst = from + hours.indexOf(Math.max(...hours)) * HOUR
  const when = `${count === 1 ? 'Between' : 'The most between'} ${clock.time(worst)} and ${clock.time(worst + HOUR)}`
  return {
    name: its.name,
    means: its.means,
    count,
    hours,
    at: only === undefined || others.length > 0 ? null : addressOf(only),
    when,
  }
}

/** What should not happen, by the hour: docs/specs/004-interface-design/pages.md, "The page of a project". */
export const WentBadly = {
  /** Null where its makers call nothing bad. */
  of: (
    { from, events }: LastHours,
    { daily, names, versions }: Pick<HappenedThere, 'daily' | 'names' | 'versions'>,
    clock: Clock,
  ): WentBadly | null => {
    const called = Called.by(names)
    const known: readonly ProjectEvent[] = daily.map(({ event }) => event)
    const hoursOf = new Map(events.map(({ event, hours }) => [JSON.stringify(event), hours]))
    const all = names.names
      .filter(({ more, name }) => more === 'bad' && !name.includes(BLANK))
      .map((its): Told => {
        const those = its.events
          .flatMap((one) =>
            one.length === 3
              ? [one]
              : known.filter(([category, action]) => category === one[0] && action === one[1]),
          )
          // How long something took is told beside what is good for it.
          .filter((one) => !called.isOfTiming(one))
        const keys = new Set(those.map((one) => JSON.stringify(one)))
        const each = [...keys].flatMap((key) => {
          const hours = hoursOf.get(key)
          return hours === undefined ? [] : [hours]
        })
        const hours = Array.from({ length: HOURS }, (_, nth) =>
          sumOf(each.map((one) => Number(one[nth]))),
        )
        return {
          its,
          events: those,
          keys,
          isOfTimings: its.events.every((one) => called.isOfTiming(one)),
          hours,
          count: sumOf(hours),
        }
      })
    if (all.length === 0) return null
    const told = all.filter((one) => !all.some((other) => isTypeOf(one, other)))

    const came = told.filter(({ count }) => count > 0)
    const rows = came
      .filter((one) => !came.some((other) => isSaidBy(one, other)))
      .toSorted((one, other) => other.count - one.count)
    const others = rows.slice(MOST.rows)
    const spared = told.filter(({ count, isOfTimings }) => count === 0 && !isOfTimings)
    const out = versions.filter(({ cameOut }) => cameOut >= from)
    const last = out.at(-1)
    return {
      rows: rows.slice(0, MOST.rows).map((one) => shownOf(one, from, clock)),
      more:
        others.length === 0
          ? null
          : others.map(({ its, count }) => `${its.name}: ${Count.inDigits(count)}`).join(', '),
      spared: spared.length === 0 ? null : someOf(spared.map(({ its }) => its.name)),
      versions: out.map(({ cameOut }) => (cameOut - from) / (HOURS * HOUR)),
      lastVersion: last === undefined ? null : `The last one at ${clock.time(last.cameOut)}`,
      marks: Array.from({ length: HOURS / EVERY }, (_, nth) =>
        clock.time(from + nth * EVERY * HOUR),
      ),
    }
  },
} as const
