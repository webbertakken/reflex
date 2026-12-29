import type { ByLevel, FaultOrder, FaultsFound, FaultShown, LinesCounted } from '@reflex/ledger'

/** What each project says of its lines. One that does not answer says null. */
export type LinesAt = { readonly project: string; readonly counted: LinesCounted | null }

type At<What> = What & { readonly project: string }

/** The same of several projects together, or of one. */
export type CountedAmong = Pick<LinesCounted, 'strip' | 'levels' | 'open' | 'lastLine'> & {
  readonly sources: readonly At<LinesCounted['sources'][number]>[]
  readonly notKept: readonly At<LinesCounted['notKept'][number]>[]
  /** The projects that do not answer. */
  readonly silent: readonly string[]
}

export type FaultsAt = { readonly project: string; readonly found: FaultsFound }

export type FaultsAmong = {
  readonly faults: readonly At<FaultShown>[]
  readonly many: number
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
      silent: all.flatMap(({ project, counted }) => (counted === null ? [project] : [])),
    }
  },

  /** The first of all of them, in the order in which each of them gave its own. */
  faults: (all: readonly FaultsAt[], order: FaultOrder, most: number): FaultsAmong => ({
    faults: all
      .flatMap(({ project, found }) => found.faults.map((fault) => ({ ...fault, project })))
      .toSorted(FIRST[order])
      .slice(0, most),
    many: all.reduce((sum, { found }) => sum + found.many, 0),
  }),
} as const
