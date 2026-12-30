import { CodeAround, ReadLine, type Level } from '@reflex/lines'
import type { CodeTold, LogLine } from '@reflex/messages'
import type { FactNow } from './facts.ts'
import { Faults, type Fault, type FaultChoice, type FaultsAsked } from './faults.ts'
import type { KnownProblems } from './known-problems.ts'
import { LineCounts, type ByLevel, type CountsAsked } from './line-counts.ts'
import {
  EVERY_LINE,
  LineDays,
  type FieldAsked,
  type LineKept,
  type LinesAsked,
  type LineToKeep,
} from './line-days.ts'
import { NotKept } from './not-kept.ts'
import type { ProblemNow, Refused } from './repairs.ts'
import { Sources, type CodeHome, type Source } from './sources.ts'
import type { Sql } from './sql.ts'
import type { StandingOfFault, WhyState } from './whys.ts'

const DAY = 86_400_000

/** How many points show the course of a fault in a list. By itself it has one for each stretch of the time. */
export const COURSE = 24

/** From how many of its latest lines the parts of a fault are told. */
const LATEST = 1000

/** What a reader chose, by names: docs/specs/004-interface-design/pages.md, "The page of errors". */
export type Chosen = {
  readonly levels: readonly Level[]
  readonly from: readonly string[]
  readonly notFrom: readonly string[]
}

/** Which lines to show. What is null or empty does not matter. */
export type LogQuestion = Chosen & {
  readonly since: number | null
  readonly until: number | null
  readonly words: string | null
  readonly fields: readonly FieldAsked[]
  /** The end of the page before this one, as that page told it. */
  readonly olderThan: number | null
  /** The start of the page after this one. It gives the oldest of these. */
  readonly newerThan: number | null
  readonly most: number
}

export type LogLineShown = {
  readonly number: number
  readonly at: number
  readonly level: Level
  readonly from: string
  readonly fault: number | null
  readonly part: string | null
  readonly fields: Readonly<Record<string, unknown>>
  /** Where its fields begin in its first row, or null without any. */
  readonly fieldsAt: number | null
  readonly line: string
}

export type LinesNotKept = { readonly day: number; readonly from: string; readonly lines: number }

export type LogPage = {
  /** In the order in which they were written. */
  readonly lines: readonly LogLineShown[]
  /** What to ask for the page before this one, or null when this is the first. */
  readonly olderThan: number | null
}

/** A time that is cut into as many stretches as a strip has columns. */
export type Stretches = { readonly since: number; readonly stretch: number; readonly many: number }

export type SourceCounted = {
  readonly name: string
  readonly isLasting: boolean
  readonly came: number
}

export type LinesCounted = {
  readonly strip: readonly ByLevel[]
  readonly levels: ByLevel
  /** The lasting ones first, and then the busiest. */
  readonly sources: readonly SourceCounted[]
  readonly notKept: readonly LinesNotKept[]
  /** How many faults are open that came in this time. */
  readonly open: number
  readonly lastLine: number | null
  /** When the oldest day began of which lines are kept, or null without any. */
  readonly oldestDay: number | null
}

export type FaultShown = Fault & {
  /** How it stands with the agent that somebody asked to look into it, or null where nobody did. */
  readonly looked: WhyState | null
  /** The problem that it is, once a known sentence stands in it. Then that has the say, and this has none. */
  readonly problem: ProblemNow | null
  /** How many lines of it came in the time that was asked for. */
  readonly times: number
  readonly course: readonly number[]
  /** The most first. */
  readonly sources: readonly { readonly name: string; readonly came: number }[]
  readonly levels: ByLevel
}

/** A fault as the page of its problem tells of it. */
export type FaultOfProblem = Pick<Fault, 'number' | 'all' | 'last'>

export type FaultsFound = {
  /** The errors first. */
  readonly faults: readonly FaultShown[]
  readonly many: number
  /** How many of all those are errors. The others are warnings. */
  readonly errors: number
}

/** Which line of a fault to show. */
export type WhichLine =
  | { readonly is: 'latest' | 'first' }
  | { readonly is: 'before' | 'after' | 'this'; readonly number: number }

export type FaultWhole = {
  readonly fault: FaultShown
  readonly line: LogLineShown | null
  /** Which of its lines that is, from 1 on, and how many are kept. */
  readonly nth: number
  readonly kept: number
  readonly parts: readonly { readonly name: string | null; readonly came: number }[]
  /** Of how many of its lines the parts are. */
  readonly partsOf: number
}

export type LinesAround = { readonly lines: readonly LogLineShown[]; readonly number: number }

/** How many lines to show before and after one, and whether of every source. */
export type AroundAsked = {
  readonly isWide: boolean
  readonly before: number
  readonly after: number
}

/** How lately a source wrote, and how long it was silent at most before, or null when nobody can know. */
export type SourceHeard = {
  readonly name: string
  readonly last: number | null
  readonly longest: number | null
}

/** Whether lines still come: docs/specs/011-logs/logs.md, "Silence". */
export type StillWrites = {
  /** How long all sources together were silent at most. */
  readonly longest: number | null
  readonly lasting: readonly SourceHeard[]
}

/** A page of lines, with all that stands around it. */
export type LinesFound = {
  readonly counted: LinesCounted
  readonly page: LogPage
  readonly still: StillWrites
}

/** What is known of the code that a line names. */
export type CodeSeen = CodeHome & {
  /** The rows that came with it. */
  readonly around: readonly CodeAround[]
}

/** One line, with its fault if it has one. */
export type LineSeen = {
  readonly line: LogLineShown
  readonly fault: Pick<
    FaultShown,
    'number' | 'words' | 'state' | 'problem' | 'looked' | 'all'
  > | null
  readonly around: LinesAround
  readonly code: CodeSeen
}

export type FaultLookedAt = {
  readonly time: Stretches
  readonly which: WhichLine
  /** How many of the lines around the one that is shown. */
  readonly around: AroundAsked
}

/** A fault with all that stands around it. */
export type FaultSeen = FaultWhole & {
  /** Null without a line. */
  readonly around: LinesAround | null
  /** Where the code lies on the machine of the makers. */
  readonly code: CodeSeen
  /** What came of having it looked into. */
  readonly lookedInto: FactNow | null
}

export type { ByLevel, Fault, FieldAsked, Source }

const NO_SOURCE = -1

/** The numbers of lines keep the order of time only from one second to the next. */
const inTime = (lines: readonly LogLineShown[]): readonly LogLineShown[] =>
  lines.toSorted((one, other) => one.at - other.at)

const end = ({ since, stretch, many }: Stretches): number => since + stretch * many

/** Whole log lines, which only a Reflex at home keeps: docs/adr/0011-whole-logs-stay-at-home.md. */
export const Logs = {
  in: (sql: Sql, keptFor: number, known: KnownProblems, lookedInto: () => StandingOfFault) => {
    const [days, counts, faults] = [LineDays.in(sql), LineCounts.in(sql), Faults.in(sql)]
    const [sources, notKept] = [Sources.in(sql), NotKept.in(sql)]

    const showing = (): ((line: LineKept) => LogLineShown) => {
      const names = new Map(sources.all().map(({ number, name }) => [number, name]))
      return ({ number, at, level, source, fault, part, fieldsAt, fieldsEnd, line }) => ({
        number,
        at,
        level,
        from: String(names.get(source)),
        fault: fault === 0 ? null : fault,
        part,
        fields: ReadLine.fields(line, fieldsAt, fieldsEnd),
        fieldsAt,
        line,
      })
    }

    /** What nothing writes is a source without a line, or everything would be found in its place. */
    const numbersOf = (names: readonly string[]): readonly number[] => {
      const all = new Map(sources.all().map(({ name, number }) => [name, number]))
      return names.map((name) => all.get(name) ?? NO_SOURCE)
    }

    const countsOf = (chosen: Chosen, time: Stretches): CountsAsked => ({
      since: time.since,
      until: end(time),
      levels: chosen.levels,
      sources: numbersOf(chosen.from),
      notSources: numbersOf(chosen.notFrom),
    })

    const linesOf = ({ since, until, words, fields, ...chosen }: LogQuestion): LinesAsked => ({
      since,
      until,
      words,
      fields,
      levels: chosen.levels,
      sources: numbersOf(chosen.from),
      notSources: numbersOf(chosen.notFrom),
    })

    /** Puts together what the counts tell of these faults. */
    const withCourse = (
      some: readonly number[],
      asked: CountsAsked,
      { since, stretch, many }: Stretches,
      points: number,
    ): (<One extends Fault>(fault: One) => Omit<FaultShown, 'times'> & One) => {
      const names = new Map(sources.all().map(({ number, name }) => [number, name]))
      const looked = lookedInto()
      const inOne = (stretch * many) / points
      const all = Map.groupBy(
        counts.ofFaults(some, { ...asked, since }, inOne),
        ({ fault }) => fault,
      )
      return (fault) => {
        const its = all.get(fault.number) ?? []
        const sum = (which: (one: (typeof its)[number]) => boolean): number =>
          its.filter(which).reduce((sumOf, { came }) => sumOf + came, 0)
        return {
          ...fault,
          problem: known.of(fault.row),
          looked: looked(fault.number),
          course: Array.from({ length: points }, (_, nth) => sum((one) => one.nth === nth)),
          sources: [...new Set(its.map(({ source }) => source))]
            .map((source) => ({
              name: String(names.get(source)),
              came: sum((one) => one.source === source),
            }))
            .toSorted((one, other) => other.came - one.came),
          levels: {
            debug: 0,
            info: 0,
            warn: sum(({ level }) => level === 'warn'),
            error: sum(({ level }) => level === 'error'),
          },
        }
      }
    }

    const lineOf = (fault: number, which: WhichLine): LineKept | null => {
      if (which.is === 'this') return days.one(which.number)
      if (which.is === 'before') return days.ofFault(fault, { before: which.number })
      if (which.is === 'after') return days.ofFault(fault, { after: which.number })
      return days.ofFault(
        fault,
        which.is === 'first' ? { after: -1 } : { before: Number.MAX_SAFE_INTEGER },
      )
    }

    /** Forgets every day that began at this moment or before it, and all that is known of it alone. */
    const forget = (until: number): void => {
      const gone = days.days().filter((day) => day * DAY <= until)
      if (gone.length === 0) return

      for (const day of gone) days.drop(day)
      const from = (Math.max(...gone) + 1) * DAY
      counts.forget(from)
      faults.forget(from)
      notKept.forget(from / DAY)
      sources.forget(from)
    }

    /** When the oldest day began that is still kept, or null without any. */
    const oldestDay = (): number | null => {
      const day = days.days().at(-1)
      return day === undefined ? null : day * DAY
    }

    /** All that stands around the list, without reading a line. */
    const counted = (chosen: Chosen, time: Stretches, now: number): LinesCounted => {
      const asked = countsOf(chosen, time)
      const bySource = counts.bySource({ ...asked, sources: [], notSources: [] })
      const all = sources.all()
      const names = new Map(all.map(({ number, name }) => [number, name]))
      const strip = counts.strip(asked, time.stretch, time.many)
      return {
        strip,
        levels:
          asked.levels.length === 0
            ? LineCounts.sum(strip)
            : counts.byLevel({ ...asked, levels: [] }),
        sources: all
          .flatMap(({ number, name, isLasting }) => {
            const came = bySource.get(number) ?? 0
            return came === 0 ? [] : [{ name, isLasting, came }]
          })
          .toSorted(
            (one, other) =>
              Number(other.isLasting) - Number(one.isLasting) || other.came - one.came,
          ),
        notKept: notKept
          .since(LineDays.dayOf(time.since), LineDays.dayOf(end(time)))
          .map(({ day, source, lines }) => ({
            day: day * DAY,
            from: String(names.get(source)),
            lines,
          })),
        open: faults.open(time.since, now),
        lastLine: sources.last(),
        oldestDay: oldestDay(),
      }
    }

    const still = (now: number): StillWrites => {
      const longest = counts.longestSilences(now)
      return {
        longest: longest.ofAll,
        lasting: sources
          .all()
          .filter(({ isLasting }) => isLasting)
          .map(({ number, name, last }) => ({
            name,
            last,
            longest: longest.of.get(number) ?? null,
          })),
      }
    }

    const faultsOf = (
      chosen: Chosen,
      time: Stretches,
      asked: FaultsAsked,
      now: number,
    ): FaultsFound => {
      const which = countsOf(chosen, time)
      const { faults: some, ...found } = faults.among(counts.byFault(which), asked, now)
      const shown = withCourse(
        some.map(({ number }) => number),
        which,
        time,
        COURSE,
      )
      return { ...found, faults: some.map(shown) }
    }

    /** The code of a line, or only where code lies when there is no line. */
    const codeOf = (number: number | null): CodeSeen => ({
      ...sources.home(),
      around: number === null ? [] : days.codeOf(number),
    })

    const aroundLine = (line: LineKept, { isWide, before, after }: AroundAsked): LinesAround => {
      const { number } = line
      const asked = { ...EVERY_LINE, sources: isWide ? [] : [line.source] }
      const lines = [
        ...days.nearest(asked, { before: number }, before).toReversed(),
        line,
        ...days.nearest(asked, { after: number }, after),
      ]
      return { lines: inTime(lines.map(showing())), number }
    }

    const aroundOf = (number: number, asked: AroundAsked): LinesAround | null => {
      const line = days.one(number)
      return line && aroundLine(line, asked)
    }

    /** One page of the lines that are asked for: the newest that there are. */
    const find = (asked: LogQuestion): LogPage => {
      const { olderThan, newerThan, most } = asked
      const isAfter = newerThan !== null
      const side = isAfter ? { after: newerThan } : { before: olderThan ?? Number.MAX_SAFE_INTEGER }
      const found = days.nearest(linesOf(asked), side, most + 1)
      const page = found.slice(0, most)
      const oldest = page.at(-1)
      const inOrder = isAfter ? page : page.toReversed()
      return {
        lines: inTime(inOrder.map(showing())),
        olderThan: oldest !== undefined && !isAfter && found.length > most ? oldest.number : null,
      }
    }

    const faultOf = (
      number: number,
      time: Stretches,
      which: WhichLine,
      now: number,
    ): FaultWhole | null => {
      const fault = faults.find(number, now)
      if (fault === null) return null

      const asked = countsOf({ levels: [], from: [], notFrom: [] }, time)
      const shown = withCourse([number], asked, time, time.many)(fault)
      const line = lineOf(number, which)
      const its = line?.fault === number ? line : null
      const latest = days.latestOfFault(
        number,
        { ...EVERY_LINE, since: asked.since, until: asked.until },
        LATEST,
      )
      return {
        fault: { ...shown, times: shown.levels.warn + shown.levels.error },
        line: its && showing()(its),
        nth: its === null ? 0 : days.countOfFault(number, its.number),
        kept: days.countOfFault(number),
        parts: [...Map.groupBy(latest, ({ part }) => part)]
          .map(([name, lines]) => ({ name, came: lines.length }))
          .toSorted((one, other) => other.came - one.came),
        partsOf: latest.length,
      }
    }

    /** Why nobody can say anything of a fault, or null when they can. */
    const refusalOf = (number: number, now: number): Refused | null => {
      const fault = faults.find(number, now)
      const problem = fault && known.numberOf(fault.row)
      return problem === null
        ? null
        : { refused: `it is problem ${problem}, which has choices of its own` }
    }

    return {
      sources,
      /** Takes what somebody says of a fault, unless that is a problem, which has choices of its own. */
      choose: (number: number, choice: FaultChoice, now: number): Fault | Refused | null =>
        refusalOf(number, now) ?? faults.choose(number, choice, now),

      refusalOf,

      /** The faults that are this problem, the last seen first. */
      ofProblem: (problem: number): readonly FaultOfProblem[] =>
        faults
          .rows()
          .filter(({ row }) => known.numberOf(row) === problem)
          .map(({ number, all, last }) => ({ number, all, last })),

      /** Takes lines as they were sent. None is later than now, and one that is too old is left out. */
      add: (sent: readonly LogLine[], now: number, told: readonly CodeTold[] = []): void => {
        const young = sent.filter(({ at }) => LineDays.dayOf(at) * DAY > now - keptFor)
        if (young.length === 0) return

        const inTheirOrder = young.toSorted((one, other) => one.at - other.at)
        const numbers = sources.wrote(
          new Map(inTheirOrder.map(({ from, at }) => [from, Math.min(at, now)])),
        )
        const { folders } = sources.home()
        const code = told.map(CodeAround.withoutSecrets)
        const read = young.map((line) => ({
          ...ReadLine.of(line, folders),
          code: CodeAround.ofLine(line.line, folders, code),
          at: Math.min(line.at, now),
          level: line.level,
          source: Number(numbers.get(line.from)),
        }))
        const grave = read.flatMap(({ at, level, fault }) =>
          fault === null ? [] : [{ at, level, fault }],
        )
        const faultNumbers = grave.length === 0 ? new Map<number, number>() : faults.add(grave)
        const lines: readonly LineToKeep[] = read.map((line) => ({
          ...line,
          faultNumber: line.fault === null ? 0 : Number(faultNumbers.get(line.fault.key)),
        }))
        counts.add(lines)
        days.add(notKept.leaveOut(lines))
      },

      find,

      /** One page of lines, with all that stands around it. */
      lines: (chosen: Chosen, time: Stretches, asked: LogQuestion, now: number): LinesFound => ({
        counted: counted(chosen, time, now),
        page: find(asked),
        still: still(now),
      }),

      /** One line, with all that its page tells. */
      lineSeen: (number: number, around: AroundAsked, now: number): LineSeen | null => {
        const line = days.one(number)
        if (line === null) return null

        const fault = faults.find(line.fault, now)
        return {
          line: showing()(line),
          fault: fault && {
            number: fault.number,
            words: fault.words,
            state: fault.state,
            problem: known.of(fault.row),
            looked: lookedInto()(fault.number),
            all: fault.all,
          },
          around: aroundLine(line, around),
          code: codeOf(line.number),
        }
      },

      /** One line, or null when it is not there. */
      one: (number: number): LogLineShown | null => {
        const line = days.one(number)
        return line && showing()(line)
      },

      /** The lines before and after one, of the same source or of all of them. */
      around: aroundOf,

      counted,

      still,

      faults: faultsOf,

      /** How many faults are open that came since. */
      openSince: faults.open,

      /** What goes wrong in a time, with all that stands around the list. */
      errors: (chosen: Chosen, time: Stretches, asked: FaultsAsked, now: number) => ({
        counted: counted(chosen, time, now),
        found: faultsOf(chosen, time, asked, now),
      }),

      fault: faultOf,

      /** One fault, with all that its page tells. */
      faultSeen: (
        number: number,
        { time, which, around }: FaultLookedAt,
        now: number,
      ): Omit<FaultSeen, 'lookedInto'> | null => {
        const whole = faultOf(number, time, which, now)
        return (
          whole && {
            ...whole,
            around: whole.line && aroundOf(whole.line.number, around),
            code: codeOf(whole.line?.number ?? null),
          }
        )
      },

      forget,

      /** Forgets the oldest day for want of room, and gives when it began, or null when only one is left. */
      giveUpOldest: (): number | null => {
        const day = oldestDay()
        if (day === null || days.days().length === 1) return null
        forget(day)
        return day
      },

      oldest: oldestDay,
    }
  },
} as const
