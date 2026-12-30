import { Course, Day, Period } from '@reflex/counting'
import type { ProjectWhole } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { Happenings } from './happenings.ts'
import { Lane, type Health } from './lane.ts'
import { UsualDay } from './usual-day.ts'
import { say, type Wording } from './wording.ts'

/** A chart of fewer days than these would say nothing. */
const LEAST_DAYS = 3

/** A day of the week needs so many days before it to be held against. */
const LEAST_BEFORE = 3

/** What a project is there for on one day. */
export type DayColumn = { readonly name: string; readonly count: number }

/** What stands over the page of a project: its lane of the first page, grown. */
export type ProjectTop = {
  readonly lane: Lane
  /** As in `90 this week`, which stands at the days, or null without any. */
  readonly week: string | null
  /** What a day brings that is neither the best nor the worst, as in `44 on a usual day`. */
  readonly usual: string | null
  /** The last days, of which the running one is the last. Empty with too few for a chart. */
  readonly days: readonly DayColumn[]
  /** The days aloud. */
  readonly saysDays: string | null
}

const IS: Readonly<Record<Health, string>> = {
  'no answer': 'gives no answer',
  failing: 'is failing',
  'has errors': 'has errors',
  'quiet again': 'is quiet again',
  late: 'is late',
  silent: 'is silent',
  'in repair': 'is in repair',
  'being renewed': 'is being renewed',
  'over budget': 'is over budget',
  new: 'is new',
  well: 'is well',
}

const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' })

/** As in `Mon 41, Tue 49`. */
const aloud = (days: readonly DayColumn[]): string =>
  days.map(({ name, count }) => `${name} ${Count.inDigits(count)}`).join(', ')

export const ProjectTop = {
  of: (
    project: string,
    { news, thisWeek }: Pick<ProjectWhole, 'news' | 'thisWeek'>,
    there: Happenings,
    clock: Clock,
    /** What stands right below it by its address, to be decided or as what can wait. */
    asked: readonly string[] = [],
  ): ProjectTop => {
    const { counts, each: all } = news.pulse.vital
    const isByDay = counts !== 'repositories'
    // Only of repositories a month can be too full to tell.
    const each = isByDay ? all.filter((count) => count !== null) : []
    const today = Day.of(new Date(clock.now))
    const sinceMonday = today - Period.days({ week: Day.week(today) }).from + 1
    const group = typeof counts === 'string' ? undefined : there.groupNamed(counts.group)
    const inGroup = (group?.course ?? Course.sum([])).days
      .slice(-sinceMonday)
      .reduce((sum, count) => sum + count, 0)
    const week = typeof counts === 'string' ? thisWeek : inGroup
    const whole = Lane.of(project, news, clock)
    // What stands right under the top is told there, with all that is said of it.
    const lane: Lane = {
      ...whole,
      reasons: whole.reasons.filter(({ at }) => at === null || !asked.includes(at)),
    }
    const now = each.at(-1) ?? 0
    // Who came on several days is one of the week, so its days come to more than that.
    const isOnceEach =
      typeof counts === 'string' &&
      each.slice(-sinceMonday).reduce((sum, count) => sum + count, 0) > Number(week)
    const usual = UsualDay.of(news.pulse.vital, LEAST_BEFORE)
    const days =
      each.length < LEAST_DAYS
        ? []
        : each.map((count, nth) => ({
            name: WEEKDAY.format(Day.begins(today - each.length + 1 + nth)),
            count,
          }))
    return {
      lane,
      // On the first day of a week the week is that day.
      week:
        days.length > 0 && week !== null && week > now
          ? `${Count.inDigits(week)} this week${isOnceEach ? ', each of them once' : ''}`
          : null,
      usual: usual === null ? null : `${Count.inDigits(usual)} on a usual day`,
      days,
      saysDays: days.length === 0 ? null : aloud(days),
    }
  },

  /** As in `harbour is failing. 49 visitors today, 41 yesterday.` */
  says: (name: string, { lane: { health, vital } }: ProjectTop): Wording => {
    const much = vital === null ? '' : ` ${capital(Lane.much(vital))}.`
    return say`${{ is: 'name', text: name }} ${IS[health]}.${much}`
  },
} as const
