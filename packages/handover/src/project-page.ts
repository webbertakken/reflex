import { Period, type ProjectEvent } from '@reflex/counting'
import type { EventsLately, HappenedThere, News, ProjectWhole, UsedIn } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Fact } from './fact.ts'
import { capital, fact, Handover } from './handover.ts'
import { MeasuredShort } from './measured-short.ts'
import { Parts, type Part } from './parts.ts'
import { ShortNews } from './short-news.ts'
import { Times } from './times.ts'
import { usageIn } from './usage.ts'
import { say, type Wording } from './wording.ts'

/** So many of the last months stand in the chart. */
const IN_THE_CHART = 4

/** How many things each part shows: docs/specs/004-interface-design/pages.md, "The page of a project". */
const MOST = { Decide: 12, Check: 6, Look: 12 } as const

/** What stands before a row or above a column, and the time that its facts are of, as in `2026-11`. */
export type Head = { readonly name: string; readonly at?: string }

/** Numbers of a project, of which each row or each column is of one time. */
export type Table = {
  readonly name: string
  /** What stands above each number. */
  readonly heads: readonly Head[]
  readonly rows: readonly (Head & { readonly counts: readonly Wording[] })[]
  /** How many more rows there are, or null when these are all. */
  readonly more: Wording | null
}

/** A month of the chart: docs/specs/004-interface-design/parts.md, "The months". */
export type MonthColumn = {
  readonly name: string
  readonly by: number
  readonly count: string
  /** Whether it is known who of them is new. */
  readonly isApart: boolean
  /** Those who came before, and among them those who came for the third month in a row. */
  readonly before: number
  readonly inARow: number
  /** Those of the month before who came again, and which share of it they are. */
  readonly again: { readonly count: number; readonly share: string } | null
  /** The same aloud. */
  readonly says: Wording
}

export type ProjectPage = {
  readonly project: string
  readonly says: Wording
  readonly below: Wording
  /** How many of its things need a person, or null when none does. */
  readonly needs: Wording | null
  /** What needs a person, what goes on without one, and what is only counted. */
  readonly parts: readonly Part[]
  /** What happened lately, or null when nothing ever did. */
  readonly happened: (ShortNews & { readonly isHeadline: boolean }) | null
  /** How what is measured there stands, or null where nothing is. */
  readonly measured: Wording | null
  /** Those that have something in them. */
  readonly tables: readonly Table[]
  /** The oldest first. Empty while one month alone would have nothing to be compared with. */
  readonly chart: readonly MonthColumn[]
}

type Who = News['users']

const ONE = { repositories: 'repository', visitors: 'visitor', visits: 'visit' } as const

/** Until a whole month is over, what happened lately is the most that anybody knows. */
const headline = (
  [last, before]: readonly UsedIn[],
  who: Who,
  now: number,
  happened: ShortNews | null,
): Wording => {
  if (last === undefined) return happened?.says ?? say`No whole month yet.`

  const within = Times.within(last.period, now)
  if (last.by === 0) return say`No ${ONE[who]} came ${within}.`
  if (last.cameBack === null || before === undefined) {
    return say`${fact('used', capital(Fact.says({ name: 'used' }, Number(last.by), who)))} came ${within}.`
  }
  const share = fact('came-back', Fact.says({ name: 'came-back' }, last.cameBack, who))
  return say`${share} of the ${who} of ${Times.name(before.period, now)} came back ${within}.`
}

const HEADS = { repositories: 'Repositories', visitors: 'Visitors', visits: 'Visits' } as const

const timeOf = (period: Period, now: number): Head => ({
  name: capital(Times.name(period, now).replace('the ', '')),
  at: Period.toText(period),
})

const tableOf = (name: string, used: readonly UsedIn[], who: Who, now: number): Table[] => {
  // Visits tell nothing else, and only months can come in a row.
  const more = ['New', 'Came back', ...(name === 'By the month' ? ['Three months in a row'] : [])]
  const heads = [HEADS[who], ...(who === 'visits' ? [] : more)].map((head) => ({ name: head }))
  const rows = used.map((one) => {
    const { by, fresh, cameBack, threeMonths } = usageIn(one, who)
    return {
      ...timeOf(one.period, now),
      // The unit stands above them all.
      counts: [by.slice(0, 1), fresh, cameBack, threeMonths].slice(0, heads.length),
    }
  })
  return rows.length === 0 ? [] : [{ name, heads, rows, more: null }]
}

/** A number that has its unit above it, or that nobody knows. */
const bare = (its: { name: 'used' | 'folders'; way?: string }, value: number | null): Wording =>
  value === null
    ? say`not known`
    : say`${Fact.part(its, `about ${Count.inDigits(Math.round(value))}`)}`

const waysIn = (lately: ProjectWhole['ways'], now: number): Table[] => {
  if (lately === null) return []

  const [last, theOneBefore] = [
    timeOf({ month: lately.month }, now),
    timeOf({ month: lately.month - 1 }, now),
  ]
  return [
    {
      name: 'Repositories by way in',
      heads: [last, theOneBefore, { ...last, name: 'Folders' }],
      rows: lately.ways.map(({ way, repositories, before, folders }) => {
        const by = way === null ? {} : { way }
        return {
          name: way ?? 'All together',
          counts: [
            bare({ name: 'used', ...by }, repositories),
            bare({ name: 'used', ...by }, before),
            bare({ name: 'folders', ...by }, folders),
          ],
        }
      }),
      more: null,
    },
  ]
}

/** What a table of visits is called, and what it counts besides those that it shows. */
type Visits = { readonly name: string; readonly other: string }

const PARTS: Visits = { name: 'Visits by part of the site', other: 'other part' }

const PAGES: Visits = { name: 'Visits by page', other: 'other page' }

const toWhere = ([, , where = '']: ProjectEvent): string => where

const visits = (
  { name, other }: Visits,
  { periods, all, first }: EventsLately,
  now: number,
): Table[] => {
  if (all === 0) return []

  const more = all - first.length
  return [
    {
      name,
      heads: periods.map((period) => timeOf(period, now)),
      rows: first.map(({ event, counts }) => ({
        name: toWhere(event),
        counts: counts.map(
          (count) => say`${Fact.part({ name: 'happened', event }, Count.inDigits(count))}`,
        ),
      })),
      more: more === 0 ? null : say`${Count.of(more, other)} had fewer visits.`,
    },
  ]
}

const alone = (name: 'new' | 'three-months', value: number, who: Who): string =>
  Fact.says({ name }, value, who).replace(/ \w+$/, '')

const columnOf = (used: UsedIn, before: UsedIn | undefined, who: Who, now: number): MonthColumn => {
  const { period, fresh, cameBack, threeMonths } = used
  const by = Number(used.by)
  const count = Fact.says({ name: 'used' }, by, who)
  const more = [
    ...(fresh === null ? [] : [`${alone('new', fresh, who)} of them new`]),
    ...(threeMonths === null
      ? []
      : [`${alone('three-months', threeMonths, who)} for the third month in a row`]),
  ]
  return {
    name: Times.name(period, now),
    by,
    count: Count.inDigits(Math.round(by)),
    isApart: fresh !== null,
    before: fresh === null ? 0 : by - fresh,
    inARow: threeMonths ?? 0,
    again:
      before === undefined || cameBack === null
        ? null
        : {
            count: cameBack * Number(before.by),
            share: Fact.says({ name: 'came-back' }, cameBack, who),
          },
    says: say`${capital(Times.within(period, now))} ${count} came${more.length === 0 ? '' : `, ${more.join(' and ')}`}.`,
  }
}

export const ProjectPage = {
  of: (project: string, whole: ProjectWhole, there: HappenedThere, clock: Clock): ProjectPage => {
    const { news, onlyCounted } = whole
    const { users, lastMessage } = news
    const { months, weeks, days } = whole.usedOverTime
    const { parts, needYou } = Parts.of([{ project, news }], { most: MOST, isAlone: true }, clock)
    const happened = ShortNews.of(project, there, clock.now)
    const isEarly = months.length === 0 && happened !== null
    const inChart = months.slice(0, IN_THE_CHART)
    return {
      project,
      says: headline(months, users, clock.now, happened),
      below: say`${Handover.lastCame(lastMessage, clock)}${isEarly ? ' Who uses it is told once a whole month is over.' : ''}`,
      needs: needYou === 0 ? null : Handover.needs(needYou),
      parts: [...parts, ...Parts.onlyCounted(project, onlyCounted, clock)],
      measured: news.measured && MeasuredShort.says(news.measured, 'measurement'),
      happened: happened && { ...happened, isHeadline: isEarly },
      tables: [
        ...tableOf('By the month', months, users, clock.now),
        ...tableOf('By the week', weeks, users, clock.now),
        ...waysIn(whole.ways, clock.now),
        ...visits(PARTS, whole.parts, clock.now),
        ...visits(PAGES, whole.pages, clock.now),
        ...tableOf('By the day', days, users, clock.now),
      ],
      chart:
        inChart.length < 2
          ? []
          : inChart
              .map((one, nth) => columnOf(one, inChart[nth + 1], users, clock.now))
              .toReversed(),
    }
  },
} as const
