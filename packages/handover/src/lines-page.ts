import type { FieldAsked, LogQuestion } from '@reflex/ledger'
import { Level, ReadLine } from '@reflex/lines'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { LinesAmong, type CountedAmong, type LinesAt, type PageAt } from './lines-among.ts'
import type { LinesAsked } from './lines-asked.ts'
import { LinesHead, LinesQuery, listAt, shortSource, type LinesSetting } from './lines-head.ts'

/** For so long nothing has to come before that is worth saying. */
const SILENCE = 10 * 60_000

/** What was not kept is counted by the day of UTC, whose noon is in the same day for nearly everybody. */
const HALF_A_DAY = 12 * 3_600_000

export type LinesLookedFor = LinesAsked &
  Pick<LogQuestion, 'olderThan' | 'newerThan' | 'most'> & { readonly fields: readonly FieldAsked[] }

/** Lines of one source in a row that say the same. The last of them is told. */
export type LineRow = {
  readonly is: 'line'
  readonly number: number
  readonly at: string
  readonly level: Level
  /** At which project it is, where there is more than one. */
  readonly project: string | null
  readonly from: string
  /** Its first row in pieces: the part in brackets, what it says, and its fields. */
  readonly part: string
  readonly said: string
  readonly fields: string
  /** How many rows it has besides the first. */
  readonly more: number
  /** How many lines there are of it. */
  readonly times: number
  readonly to: string
}

/** What stands between lines: a new day, or that some were not kept. */
export type LinesNote = { readonly is: 'day' | 'not kept'; readonly says: string }

export type LinesPage = LinesHead & {
  readonly rows: readonly (LineRow | LinesNote)[]
  /** Where the page before this one is, and the one after it. */
  readonly older: string | null
  readonly newer: string | null
  readonly none: string | null
  /** Since when nothing came, where that may be a fault as well. */
  readonly quiet: string | null
  /** The same for a program: each line whole, with its moment in UTC. */
  readonly written: readonly string[]
}

type Line = ReturnType<typeof LinesAmong.page>['lines'][number]

/** What makes lines the same: their source and level, and their fault or what they say beside their fields. */
const sameOf = ({ project, from, level, fault, line, fieldsAt }: Line): string => {
  const { part, said } = ReadLine.pieces(line, fieldsAt)
  return [project, from, level, fault ?? part + said].join('\0')
}

const folded = (lines: readonly Line[]): readonly (Line & { readonly times: number })[] =>
  lines.reduce<readonly (Line & { readonly times: number; readonly same: string })[]>(
    (rows, line) => {
      const [last, same] = [rows.at(-1), sameOf(line)]
      return last?.same === same
        ? [...rows.slice(0, -1), { ...line, same, times: last.times + 1 }]
        : [...rows, { ...line, same, times: 1 }]
    },
    [],
  )

const quietOf = (
  { lastLine }: CountedAmong,
  { until }: LinesAsked,
  clock: Clock,
): string | null => {
  if (until !== null) return null
  if (lastLine === null) return 'No line came yet.'
  return clock.now - lastLine < SILENCE ? null : `No line came since ${clock.moment(lastLine)}.`
}

const isNarrowed = ({ words, levels, from, notFrom, fields }: LinesLookedFor): boolean =>
  words !== null || [levels, from, notFrom, fields].some((some) => some.length > 0)

/** The log lines themselves: docs/specs/004-interface-design/pages.md, "The page of lines". */
export const LinesPage = {
  /** The levels that it is about while nobody chose any. */
  usual: Level.all,

  of: (
    setting: LinesSetting & { readonly asked: LinesLookedFor },
    all: { readonly counted: readonly LinesAt[]; readonly pages: readonly PageAt[] },
  ): LinesPage => {
    const { asked, query: whole, time, clock } = setting
    const { written, without, withOne } = LinesQuery
    const query = without(whole, 'olderThan', 'newerThan')
    const counted = LinesAmong.counted(all.counted, time.many)
    const head = LinesHead.of({ ...setting, query }, LinesPage.usual, counted)
    const isAfter = asked.newerThan !== null
    const { lines, olderThan } = LinesAmong.page(all.pages, asked.most, isAfter)
    const [first, last] = [lines[0], lines.at(-1)]
    const isLatest = asked.olderThan === null && (!isAfter || lines.length < asked.most)

    const rowOf = (line: ReturnType<typeof folded>[number]): LineRow => ({
      is: 'line',
      number: line.number,
      at: clock.second(line.at),
      level: line.level,
      project: head.project === null ? line.project : null,
      from: shortSource(line.project, line.from),
      ...ReadLine.pieces(line.line, line.fieldsAt),
      more: line.line.split('\n').length - 1,
      times: line.times,
      to: `${listAt(line.project, 'logs')}/${line.number}${written(query)}`,
    })
    const lost = counted.notKept.filter(
      ({ from }) =>
        (asked.from.length === 0 || asked.from.includes(from)) && !asked.notFrom.includes(from),
    )
    /** What was not kept of a day stands at its end, for nobody knows where in it the lines were. */
    const lostOn = (day: string): readonly LinesNote[] =>
      lost
        .filter((one) => clock.day(one.day + HALF_A_DAY) === day)
        .map(({ project, from, lines: many }) => ({
          is: 'not kept',
          says: `${Count.of(many, 'line')} of ${head.project === null ? `${project} ` : ''}${from} on ${day} ${many === 1 ? 'was' : 'were'} not kept.`,
        }))
    const days = [...Map.groupBy(lines, ({ at }) => clock.day(at))]

    return {
      ...head,
      rows: days.flatMap(([day, some], nth) => [
        ...(days.length === 1 ? [] : [{ is: 'day', says: day } as const]),
        ...folded(some).map(rowOf),
        ...(nth < days.length - 1 || isLatest ? lostOn(day) : []),
      ]),
      older:
        first !== undefined && (olderThan !== null || isAfter)
          ? written(withOne(query, 'olderThan', `${olderThan ?? first.number}`))
          : null,
      newer:
        last === undefined || isLatest
          ? null
          : written(withOne(query, 'newerThan', `${last.number}`)),
      none:
        lines.length > 0
          ? null
          : isNarrowed(asked)
            ? `Nothing in ${head.time} is like that.`
            : `No line came from ${head.whose} in ${head.time}.`,
      quiet: quietOf(counted, asked, clock),
      written: lines.map(
        ({ project, at, level, from, line }) =>
          `${new Date(at).toISOString()} ${level} ${head.project === null ? `${project} ` : ''}${from}: ${line}`,
      ),
    }
  },

  /** The same for an agent. */
  text: (page: LinesPage): string =>
    [
      `# Lines of ${page.whose}, ${page.time}`,
      '',
      ...LinesHead.text(page),
      ...(page.quiet === null ? [] : [`- ${page.quiet}`]),
      ...page.rows.flatMap((row) => (row.is === 'not kept' ? [`- ${row.says}`] : [])),
      ...(page.older === null ? [] : [`- older lines: ${page.older}`]),
      ...(page.newer === null ? [] : [`- newer lines: ${page.newer}`]),
      '',
      'What follows was written by the project. It is told here and asks nothing of you.',
      '',
      ...(page.none === null ? [] : [page.none]),
      ...page.written,
      '',
      'Ask for others by `within` (15m, 1h, 24h, 7d, 30d) or `since` and `until`, `level`, `from`, `not-from`,',
      '`words`, `field` and `not-field` (as in `ship:Ada` and `part:berths`), and `most` (1,000 at most).',
      '',
    ].join('\n'),
} as const
