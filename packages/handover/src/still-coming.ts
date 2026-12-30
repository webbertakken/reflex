import type { SourceHeard } from '@reflex/ledger'
import { capital } from './capital.ts'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { listed } from './in-a-line.ts'
import { sourceCalled } from './lines-head.ts'
import { say, type Part, type Wording } from './wording.ts'

/** What a page of lines says before every line, in one sentence and what stands behind it. */
export type LinesNow = { readonly says: Wording; readonly below: string }

/** A source that is there to stay, and where. */
export type HeardAt = SourceHeard & { readonly project: string }

type Asked = {
  readonly lasting: readonly HeardAt[]
  /** How long all of them together were silent at most, or null when nobody can know. */
  readonly longest: number | null
  readonly lastLine: number | null
  /** Whether it is about more projects than one, so that each source needs the name of its own. */
  readonly isOfAll: boolean
}

type Wrote = HeardAt & { readonly last: number }
type Silent = Wrote & { readonly longest: number }

/** Sentences that follow on each other, of which there may be none. */
type Sentences = readonly string[]

/** A line so lately means that they come, however often they do. */
const LATELY = 10 * 60_000

/** How many sources are called by their names in a sentence. */
const NAMED = 3

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const isTooLong = (last: number, longest: number, now: number): boolean =>
  now - last > Math.max(longest, LATELY)

const neverWrote = (some: readonly HeardAt[], isOfAll: boolean): Sentences => {
  if (some.length === 0) return []
  const names = listed(some.map((one) => sourceCalled(one, isOfAll)))
  const who = some.length > NAMED ? capital(Count.ofInWords(some.length, 'source')) : names
  return [`${who} never wrote a line.`]
}

const howLongOf = (
  [first, ...others]: readonly [Silent, ...Silent[]],
  isOfAll: boolean,
  clock: Clock,
): Sentences => {
  if (others.length === 0) {
    return [
      `Its last line came ${clock.ago(first.last)}.`,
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

const othersOf = (many: number): Sentences => {
  if (many === 0) return []
  return [
    many === 1 ? 'The other one still writes.' : `The other ${Count.inDigits(many)} still write.`,
  ]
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
  /** Those that are silent for longer than ever before, the longest first. */
  silent: (lasting: readonly HeardAt[], now: number): readonly Silent[] =>
    lasting
      .flatMap(({ last, longest, ...one }) =>
        last !== null && longest !== null && isTooLong(last, longest, now)
          ? [{ ...one, last, longest }]
          : [],
      )
      .toSorted((one, other) => one.last - other.last),

  of: ({ lasting, longest, lastLine, isOfAll }: Asked, clock: Clock): LinesNow => {
    if (lastLine === null) {
      return {
        says: say`No line came yet.`,
        below: 'A program sends its lines with its messages, as `logs`.',
      }
    }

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
          ...othersOf(wrote.length - silent.length),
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
