import type { LinesAround } from '@reflex/ledger'
import type { Level } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import type { AroundLookedAt } from './lines-asked.ts'
import { LinesQuery, listAt, shortSource } from './lines-head.ts'

/** How many lines there are at each side at first, how many more each time, and at most. */
const A_FEW = 25
const MOST = 500

export type LineInRow = {
  readonly number: number
  readonly at: string
  readonly level: Level
  readonly from: string
  readonly first: string
  /** How many rows it has besides the first. */
  readonly more: number
  readonly isThis: boolean
  readonly to: string
}

/** The lines around one: docs/specs/011-logs/logs.md, "What can be asked". */
export type AroundOne = {
  readonly isWide: boolean
  readonly lines: readonly LineInRow[]
  readonly earlier: string | null
  readonly later: string | null
  /** The same with every source, or with this one alone. */
  readonly other: string
  readonly close: string
}

type Shown = {
  readonly project: string
  /** What names the line on the page where this stands. */
  readonly own: LinesQuery
  /** What was asked of the list. */
  readonly query: LinesQuery
  readonly clock: Clock
}

export const AroundOne = {
  few: A_FEW,
  most: MOST,

  /** Where they are read of the line that this names. */
  leadingTo: (own: LinesQuery, around: 'same' | 'every'): string =>
    `${LinesQuery.written([...own, ['around', around]])}#around`,

  of: (
    { lines, number }: LinesAround,
    { around, earlier, later }: Pick<AroundLookedAt, 'around' | 'earlier' | 'later'>,
    { project, own, query, clock }: Shown,
  ): AroundOne => {
    const isWide = around === 'every'
    const at = lines.findIndex((line) => line.number === number)
    const ofLines = LinesQuery.written(LinesQuery.without(query, 'order', 'all'))
    const withMore = (before: number, after: number): string =>
      LinesQuery.written([
        ...own,
        ['around', isWide ? 'every' : 'same'],
        ['earlier', `${Math.min(before, MOST)}`],
        ['later', `${Math.min(after, MOST)}`],
      ])

    return {
      isWide,
      lines: lines.map((line) => {
        const [first = '', ...rows] = line.line.split('\n')
        return {
          number: line.number,
          at: clock.exact(line.at),
          level: line.level,
          from: shortSource(project, line.from),
          first,
          more: rows.length,
          isThis: line.number === number,
          to: `${listAt(project, 'logs')}/${line.number}${ofLines}`,
        }
      }),
      earlier:
        at < earlier || earlier === MOST ? null : `${withMore(earlier + A_FEW, later)}#around`,
      later:
        lines.length - at - 1 < later || later === MOST
          ? null
          : `${withMore(earlier, later + A_FEW)}#later`,
      other: AroundOne.leadingTo(own, isWide ? 'same' : 'every'),
      close: `${LinesQuery.written(own)}#line`,
    }
  },

  text: ({ isWide, lines }: AroundOne): readonly string[] => [
    `## The lines around it, of ${isWide ? 'every source' : 'the same source'}`,
    '',
    ...lines.map(
      ({ at, level, from, first, more, isThis }) =>
        `    ${isThis ? '>' : ' '} ${at} ${level} ${from}: ${first}${more === 0 ? '' : ` (${Count.of(more, 'more row')})`}`,
    ),
    '',
  ],
} as const
