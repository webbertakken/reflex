import type { StillWrites } from '@reflex/ledger'
import { capital } from './capital.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import type { CountedAmong } from './lines-among.ts'
import { shortSource, type LinesHead } from './lines-head.ts'
import type { LinesLookedFor } from './lines-page.ts'
import { fromTo } from './lines-when.ts'
import { StillComing, type LinesNow } from './still-coming.ts'
import { say } from './wording.ts'

export type StillAt = { readonly project: string; readonly still: StillWrites }

type Shown = {
  readonly asked: LinesLookedFor
  readonly head: LinesHead
  readonly counted: CountedAmong
  readonly still: readonly StillAt[]
  /** When the first and the last line were written that the page shows, or null without any. */
  readonly shows: { readonly first: number; readonly last: number; readonly many: number } | null
}

/** Several projects together are silent for no longer than each of them is. */
const longestOf = (still: readonly StillAt[]): number | null => {
  const known = still.flatMap(({ still: { longest } }) => longest ?? [])
  return known.length === 0 ? null : Math.min(...known)
}

const isNarrowed = ({ words, levels, from, notFrom, fields }: LinesLookedFor): boolean =>
  words !== null || [levels, from, notFrom, fields].some((some) => some.length > 0)

const isPaging = ({ olderThan, newerThan }: LinesLookedFor): boolean =>
  olderThan !== null || newerThan !== null

/** What is looked for in a word: an error, a warning, or a line of whatever level. */
const nounOf = ({ levels }: LinesLookedFor): string => {
  if (levels.length === 0 || levels.some((level) => level === 'info' || level === 'debug')) {
    return 'line'
  }
  const [level, other] = levels
  if (other !== undefined) return 'error or warning'
  return level === 'error' ? 'error' : 'warning'
}

/** The same with its source, or `like that` where more than that was asked. */
const lookedFor = (asked: LinesLookedFor, project: string | null): string => {
  const { words, from, notFrom, fields, levels } = asked
  const [source, ...others] = from
  const isMore = words !== null || [notFrom, fields, others].some((some) => some.length > 0)
  const isMixed = nounOf(asked) === 'line' && levels.length > 0
  const of =
    source === undefined ? '' : ` of ${project === null ? source : shortSource(project, source)}`
  return `${nounOf(asked)}${isMore || isMixed ? ' like that' : of}`
}

/** What the page of lines answers before it shows any: pages.md, "The page of lines". */
export const LinesAnswer = {
  /** Whether it shows the newest lines of all, and nobody looks for some of them. */
  isPlain: (asked: LinesLookedFor): boolean =>
    !isNarrowed(asked) && asked.until === null && !isPaging(asked),

  lasting: (still: readonly StillAt[]) =>
    still.flatMap(({ project, still: { lasting } }) => lasting.map((one) => ({ ...one, project }))),

  of: ({ asked, head, counted, still, shows }: Shown, clock: Clock): LinesNow => {
    if (LinesAnswer.isPlain(asked)) {
      const lasting = LinesAnswer.lasting(still)
      const { lastLine } = counted
      return StillComing.of(
        { lasting, longest: longestOf(still), lastLine, project: head.project },
        clock,
      )
    }

    const where = `In ${head.whose}, ${head.during}.`
    const what = lookedFor(asked, head.project)
    if (shows === null) return { says: say`No ${what} came.`, below: where }

    if (isPaging(asked)) {
      const { first, last, many } = shows
      const isOneMinute = clock.hour(first) === clock.hour(last)
      return {
        says: isOneMinute
          ? say`Lines of ${clock.moment(first)}.`
          : say`Lines from ${fromTo(first, last, clock)}.`,
        below: `${Count.of(many, 'line')} of ${head.whose}, the newest at the bottom.`,
      }
    }

    // Nobody counts by words and fields, for then every line had to be read.
    const isCounted = asked.words === null && asked.fields.length === 0
    const many = head.levels.reduce((sum, { isOn, came }) => sum + (isOn ? came : 0), 0)
    const all = `${Count.of(many, 'line')} came in ${head.whose} ${head.during}.`
    if (!isNarrowed(asked)) {
      return { says: say`${capital(Count.ofInWords(many, 'line'))} came.`, below: where }
    }
    return {
      says: say`The last ${what} came ${clock.ago(shows.last)}.`,
      below: isCounted ? all : where,
    }
  },
} as const
