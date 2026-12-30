import type {
  ByLevel,
  FaultOrder,
  FaultsFound,
  FaultShown,
  LinesCounted,
  LogLineShown,
  LogPage,
} from '@reflex/ledger'
import { Level } from '@reflex/lines'

/** What each project says of its lines. One that does not answer says null. */
export type LinesAt = { readonly project: string; readonly counted: LinesCounted | null }

type At<What> = What & { readonly project: string }

/** The same of several projects together, or of one. */
export type CountedAmong = Pick<
  LinesCounted,
  'strip' | 'levels' | 'open' | 'lastLine' | 'oldestDay'
> & {
  readonly sources: readonly (At<LinesCounted['sources'][number]> & {
    /** For how long it is silent, where that is longer than ever before. */
    readonly silent?: string
  })[]
  readonly notKept: readonly At<LinesCounted['notKept'][number]>[]
  /** The projects that do not answer. */
  readonly silent: readonly string[]
}

export type FaultsAt = { readonly project: string; readonly found: FaultsFound }

export type FaultsAmong = {
  readonly faults: readonly At<FaultShown>[]
  readonly many: number
  readonly errors: number
}

export type PageAt = { readonly project: string; readonly page: LogPage }

export type PageAmong = {
  readonly lines: readonly At<LogLineShown>[]
  /** What to ask for the page before this one, or null when this is the first. */
  readonly olderThan: number | null
}

const NOTHING: ByLevel = { debug: 0, info: 0, warn: 0, error: 0 }

const together = (one: ByLevel, other: ByLevel): ByLevel => ({
  debug: one.debug + other.debug,
  info: one.info + other.info,
  warn: one.warn + other.warn,
  error: one.error + other.error,
})

const FIRST = {
  last: (one, other) => other.last - one.last,
  most: (one, other) => other.times - one.times || other.last - one.last,
  newest: (one, other) => other.first - one.first,
} as const satisfies Record<FaultOrder, (one: FaultShown, other: FaultShown) => number>

/** Puts together what several projects say, for each keeps its lines by itself. */
export const LinesAmong = {
  counted: (all: readonly LinesAt[], columns: number): CountedAmong => {
    const said = all.flatMap(({ project, counted }) =>
      counted === null ? [] : [{ project, counted }],
    )
    const lastLines = said.flatMap(({ counted }) => counted.lastLine ?? [])
    const oldestDays = said.flatMap(({ counted }) => counted.oldestDay ?? [])
    return {
      strip: Array.from({ length: columns }, (_, nth) =>
        said.map(({ counted }) => counted.strip[nth] ?? NOTHING).reduce(together, NOTHING),
      ),
      levels: said.map(({ counted }) => counted.levels).reduce(together, NOTHING),
      sources: said
        .flatMap(({ project, counted }) => counted.sources.map((one) => ({ ...one, project })))
        .toSorted(
          (one, other) => Number(other.isLasting) - Number(one.isLasting) || other.came - one.came,
        ),
      notKept: said.flatMap(({ project, counted }) =>
        counted.notKept.map((one) => ({ ...one, project })),
      ),
      open: said.reduce((sum, { counted }) => sum + counted.open, 0),
      lastLine: lastLines.length === 0 ? null : Math.max(...lastLines),
      oldestDay: oldestDays.length === 0 ? null : Math.min(...oldestDays),
      silent: all.flatMap(({ project, counted }) => (counted === null ? [project] : [])),
    }
  },

  /**
   * One page of the lines of several projects. Lines of two projects may have one number, so those that
   * have the number at which the page ends are all on it, or the next page would never have them.
   */
  page: (all: readonly PageAt[], most: number, isAfter: boolean): PageAmong => {
    const lines = all
      .flatMap(({ project, page }) => page.lines.map((line) => ({ ...line, project })))
      .toSorted((one, other) => one.number - other.number)
    const last = isAfter ? lines.at(most - 1) : lines.at(-most)
    const some = lines.filter(({ number }) =>
      last === undefined ? true : isAfter ? number <= last.number : number >= last.number,
    )
    const [oldest] = some
    const isCut = some.length < lines.length || all.some(({ page }) => page.olderThan !== null)
    return {
      lines: some.toSorted((one, other) => one.at - other.at || one.number - other.number),
      olderThan: oldest !== undefined && isCut && !isAfter ? oldest.number : null,
    }
  },

  /** The first of all of them, the errors before the warnings, as each of them gave its own. */
  faults: (all: readonly FaultsAt[], order: FaultOrder, most: number): FaultsAmong => ({
    faults: all
      .flatMap(({ project, found }) => found.faults.map((fault) => ({ ...fault, project })))
      .toSorted(
        (one, other) => Level.rank(other.level) - Level.rank(one.level) || FIRST[order](one, other),
      )
      .slice(0, most),
    many: all.reduce((sum, { found }) => sum + found.many, 0),
    errors: all.reduce((sum, { found }) => sum + found.errors, 0),
  }),
} as const
