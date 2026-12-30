import { listed } from './in-a-line.ts'
import type { CountedAmong } from './lines-among.ts'
import { sourceCalled } from './lines-head.ts'
import { LinesQuery } from './lines-query.ts'

/** Who wrote nearly all lines, and where they are left out. */
export type Loudest = { readonly says: string; readonly to: string }

/** Of so many of a hundred lines it is worth saying who wrote them. */
const NEARLY_ALL = 80

/** So many sources at most are the few, and so many others have to be left to look at. */
const FEW = 3

/** Among many lines of a few sources nobody sees those of the others: pages.md, "The page of lines". */
export const Loudest = {
  of: ({ sources }: CountedAmong, query: LinesQuery, isOfAll: boolean): Loudest | null => {
    const all = sources.reduce((sum, { came }) => sum + came, 0)
    const inOrder = sources.toSorted((one, other) => other.came - one.came)
    const share = (many: number): number =>
      Math.floor((100 * inOrder.slice(0, many).reduce((sum, { came }) => sum + came, 0)) / all)
    const many = Array.from({ length: FEW }, (_, nth) => nth + 1).find(
      (some) => share(some) >= NEARLY_ALL,
    )
    if (many === undefined || sources.length < many + FEW) return null

    const loud = inOrder.slice(0, many)
    return {
      says: `${listed(loud.map((one) => sourceCalled(one, isOfAll)))} wrote ${share(many)} of every 100 lines.`,
      to: LinesQuery.written([...query, ...loud.map(({ name }) => ['not-from', name] as const)]),
    }
  },
} as const
