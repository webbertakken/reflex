import type { LinesAround } from '@reflex/ledger'
import type { Level } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { LinePieces } from './line-pieces.ts'
import type { AroundLookedAt } from './lines-asked.ts'
import { listAt, shortSource } from './lines-head.ts'
import { LinesQuery } from './lines-query.ts'

/** How many lines there are at each side at first, how many more each time, and at most. */
const FEW = 10
const MORE = 25
const MOST = 500

export type LineInRow = LinePieces & {
  readonly number: number
  /** Its day, on the first line of each, once there is more than one. */
  readonly day: string | null
  readonly at: string
  readonly level: Level
  readonly from: string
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
  few: FEW,
  most: MOST,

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

    const days = lines.map((line) => clock.day(line.at))
    const hasDays = new Set(days).size > 1

    return {
      isWide,
      lines: lines.map((line, nth) => ({
        number: line.number,
        day: hasDays && days[nth] !== days[nth - 1] ? String(days[nth]) : null,
        at: clock.second(line.at),
        level: line.level,
        from: shortSource(project, line.from),
        ...LinePieces.of(line),
        isThis: line.number === number,
        to: `${listAt(project, 'logs')}/${line.number}${ofLines}`,
      })),
      earlier:
        at < earlier || earlier === MOST ? null : `${withMore(earlier + MORE, later)}#around`,
      later:
        lines.length - at - 1 < later || later === MOST
          ? null
          : `${withMore(earlier, later + MORE)}#later`,
      other: `${LinesQuery.written([...own, ['around', isWide ? 'same' : 'every']])}#around`,
    }
  },

  text: ({ isWide, lines }: AroundOne): readonly string[] => [
    `## The lines around it, of ${isWide ? 'every source' : 'the same source'}`,
    '',
    ...lines.flatMap(({ day, at, level, from, part, said, fields, more, isThis }) => [
      ...(day === null ? [] : [`      ${day}`]),
      [
        `    ${isThis ? '>' : ' '} ${at} ${level} ${from}: ${part}${said.trim()}`,
        ...fields.map(({ name, value }) => `${name}=${value}`),
        ...(more === 0 ? [] : [`(${Count.of(more, 'more row')})`]),
      ].join(' '),
    ]),
    '',
  ],
} as const
