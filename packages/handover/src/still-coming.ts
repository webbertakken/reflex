import type { SourceHeard } from '@reflex/ledger'
import { Begins, type Awaits } from './begins.ts'
import { capital } from './capital.ts'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { listed } from './in-a-line.ts'
import { sourceCalled } from './lines-head.ts'
import { say, type Part, type Wording } from './wording.ts'

/** What a page of lines says before every line, in one sentence and what stands behind it. */
export type LinesNow = {
  readonly says: Wording
  readonly below: string
  /** How an agent sees to it that lines come, where none ever did. */
  readonly awaits?: Awaits
}

/** A source that is there to stay, and where. */
export type HeardAt = SourceHeard & { readonly project: string }

type Asked = {
  readonly lasting: readonly HeardAt[]
  /** How long all of them together were silent at most, or null when nobody can know. */
  readonly longest: number | null
  readonly lastLine: number | null
  /** Which project it is about, or null for all of them, so that each source needs the name of its own. */
  readonly project: string | null
}

type Wrote = HeardAt & { readonly last: number }
type Silent = Wrote & { readonly longest: number }

/** Sentences that follow on each other, of which there may be none. */
type Sentences = readonly string[]

/** A line so lately means that they come, however often they do. */
const LATELY = 10 * 60_000

/** How many sources are called by their names in a sentence. */
const NAMED = 3

const LOG_STANDS_HERE =
  'What a program writes in its log stands here, and what goes wrong in it, once it is sent with its messages.'

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const isTooLong = (last: number, longest: number, now: number): boolean =>
  now - last > Math.max(longest, LATELY)

const neverWrote = (some: readonly HeardAt[], isOfAll: boolean): Sentences => {
  if (some.length === 0) return []
  const names = listed(some.map((one) => sourceCalled(one, isOfAll)))
  const who = some.length > NAMED ? capital(Count.ofInWords(some.length, 'source')) : names
  return [`${who} never wrote a line.`]
}

/** As in `at 05:47` and `yesterday, 23:10`. */
const momentOf = (at: number, clock: Clock): string => {
  const isToday = clock.day(at) === clock.day(clock.now)
  return `${isToday ? 'at ' : ''}${clock.moment(at)}`
}

const howLongOf = (
  [first, ...others]: readonly [Silent, ...Silent[]],
  isOfAll: boolean,
  clock: Clock,
): Sentences => {
  if (others.length === 0) {
    return [
      `Its last line came ${clock.ago(first.last)}, ${momentOf(first.last, clock)}.`,
      `It was never silent for longer than ${Clock.span(first.longest)} in the week before.`,
    ]
  }
  const some = [first, ...others]
  const more = some.length - NAMED
  const told = [
    ...some.slice(0, NAMED).map((one) => `${sourceCalled(one, isOfAll)} ${clock.ago(one.last)}`),
    ...(more > 0 ? [`${Count.inWords(more)} more after that`] : []),
  ]
  return [
    `They wrote their last lines: ${listed(told)}.`,
    'None of them was ever silent for so long in the week before.',
  ]
}

const othersOf = (others: readonly HeardAt[], isOfAll: boolean): Sentences => {
  if (others.length === 0) return []
  const names = listed(others.map((one) => sourceCalled(one, isOfAll)))
  const who = others.length > NAMED ? `The other ${Count.inWords(others.length)}` : names
  return [`${who} still ${others.length === 1 ? 'writes' : 'write'}.`]
}

const asUsual = (many: number): Sentences => {
  if (many === 0) return []
  return [
    many === 1
      ? 'One source writes as it always did.'
      : `None of ${Count.inDigits(many)} sources is silent for longer than usual.`,
  ]
}

const tooSeldom = (many: number, isAlone: boolean): Sentences => {
  if (many === 0) return []
  const what = isAlone ? (many === 1 ? ' source' : ' sources') : ' more'
  return [
    `${capital(Count.inWords(many))}${what} ${many === 1 ? 'writes' : 'write'} too seldom to know.`,
  ]
}

/** Whether lines still come: docs/specs/011-logs/logs.md, "Silence". */
export const StillComing = {
  /** Before the first line of all, on the page of lines and on that of errors, which are read from them. */
  never: (project: string | null): LinesNow => ({
    says: say`No line came yet.`,
    below: LOG_STANDS_HERE,
    awaits: Begins.lines(project),
  }),

  /** Those that are silent for longer than ever before, the longest first. */
  silent: (lasting: readonly HeardAt[], now: number): readonly Silent[] =>
    lasting
      .flatMap(({ last, longest, ...one }) =>
        last !== null && longest !== null && isTooLong(last, longest, now)
          ? [{ ...one, last, longest }]
          : [],
      )
      .toSorted((one, other) => one.last - other.last),

  of: ({ lasting, longest, lastLine, project }: Asked, clock: Clock): LinesNow => {
    const isOfAll = project === null
    if (lastLine === null) return StillComing.never(project)

    if (longest !== null && isTooLong(lastLine, longest, clock.now)) {
      return {
        says: say`Lines ${worse('stopped coming')}.`,
        below: `The last one came ${clock.ago(lastLine)}. It never took longer than ${Clock.span(longest)} in the week before.`,
      }
    }

    const wrote = lasting.filter(({ last }) => last !== null)
    const never = neverWrote(
      lasting.filter(({ last }) => last === null),
      isOfAll,
    )
    const silent = StillComing.silent(lasting, clock.now)
    const [first, ...others] = silent
    if (first !== undefined) {
      const who =
        others.length === 0
          ? sourceCalled(first, isOfAll)
          : capital(Count.ofInWords(silent.length, 'source'))
      return {
        says: say`${who} ${worse('went silent')}.`,
        below: [
          ...howLongOf([first, ...others], isOfAll, clock),
          ...othersOf(
            wrote.filter(
              (one) =>
                !silent.some(({ name, project: its }) => name === one.name && its === one.project),
            ),
            isOfAll,
          ),
          ...never,
        ].join(' '),
      }
    }

    const known = wrote.filter((one) => one.longest !== null).length
    const all =
      lasting.length === 0
        ? ['Nobody said which sources should always write, so Reflex cannot tell when one stops.']
        : [...asUsual(known), ...tooSeldom(wrote.length - known, known === 0), ...never]
    const ago = clock.ago(lastLine)
    return clock.now - lastLine > LATELY
      ? { says: say`The last line came ${ago}.`, below: all.join(' ') }
      : { says: say`Lines are coming in.`, below: [`The last one came ${ago}.`, ...all].join(' ') }
  },
} as const
