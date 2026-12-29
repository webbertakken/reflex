import type { Budget } from './measured.ts'

/** From the first round that was over to the one that proved its end, by when their commits were made. */
type Span = { readonly began: number; readonly ended: number | null }

/** How far something is over its budget. */
type Far = { readonly times: number | null; readonly budget: Budget | null }

const endOf = ({ ended }: Span): number => ended ?? Infinity

/** How many times worse than its budget allows. */
const worse = ({ times, budget }: Far): number => {
  if (times === null) return 0
  return budget !== null && 'atLeast' in budget ? 1 / times : times
}

/** The measurements of one group that are over their budget at the same time: docs/specs/015-measurements/measurements.md, "One problem". */
export const GroupOver = {
  /** Those of the last time that any of them was over, each of which overlaps another. */
  together: <One>(all: readonly One[], spanOf: (one: One) => Span): readonly One[] => {
    const spans = all
      .map((one) => ({ one, ...spanOf(one) }))
      .toSorted(
        (one, other) => Number(endOf(other) > endOf(one)) - Number(endOf(other) < endOf(one)),
      )

    let began = -Infinity
    const last: One[] = []
    for (const span of spans) {
      if (endOf(span) < began) break
      began = last.length === 0 ? span.began : Math.min(began, span.began)
      last.push(span.one)
    }
    return last
  },

  /** The one that is furthest over its budget first. */
  inOrder: <One>(all: readonly One[], farOf: (one: One) => Far): readonly One[] =>
    all.toSorted((one, other) => worse(farOf(other)) - worse(farOf(one))),

  /** What is wrong, by the one that is furthest over. */
  heading: (group: string, all: readonly Far[]): string => {
    const [furthest] = GroupOver.inOrder(all, (one) => one)
    const { times = null, budget = null } = furthest ?? {}
    if (times !== null && budget !== null && 'atLeast' in budget) {
      return `${group} reaches ${Math.floor(times * 100)}% of its budget.`
    }
    const rounded = Number((times ?? 1).toPrecision(2))
    return rounded > 1
      ? `${group} takes ${rounded} times its budget.`
      : `${group} is just over its budget.`
  },
} as const
