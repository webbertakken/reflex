import { Period } from '@reflex/counting'
import type { News, ProblemInNews, ProjectWhole, UsedIn, WhatHappened } from '@reflex/ledger'
import { Autofix, type AutofixTold } from './autofix.ts'
import { Broken, CameFor } from './came-for.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Doings } from './doings.ts'
import { Fact } from './fact.ts'
import { capital, fact, Handover } from './handover.ts'
import { Happenings } from './happenings.ts'
import { HowFast } from './how-fast.ts'
import { LastHours } from './last-hours.ts'
import { LeftOutTold } from './left-out-told.ts'
import { MeasuredShort } from './measured-short.ts'
import { onceAsked } from './once-asked.ts'
import { PageName } from './page-name.ts'
import { Parts, type Part } from './parts.ts'
import { ProjectTop } from './project-top.ts'
import { ShortNews } from './short-news.ts'
import { Stretch } from './stretch.ts'
import type { Thing } from './thing.ts'
import { Times } from './times.ts'
import { usageIn } from './usage.ts'
import { VitalSaid } from './vital-said.ts'
import { WentBadly } from './went-badly.ts'
import { say, type Wording } from './wording.ts'

/** So many of the last months stand in the chart. */
const IN_THE_CHART = 4

/** What people came for, and what happened, is told of so many days. */
const DAYS_LATELY = 7

/** How many things each part shows: docs/specs/004-interface-design/pages.md, "The page of a project". */
const MOST = { Decide: 12, 'Can wait': 12, Look: 12 } as const

/** At a site what went badly stands beside who came, where a tool has a part for it. */
const MOST_BAD_OF_SITE = 3

/** What stands before a row or above a column, and the time that its facts are of, as in `2026-11`. */
export type Head = { readonly name: string; readonly at?: string }

/** Numbers of a project, of which each row or each column is of one time. */
export type Table = {
  readonly name: string
  /** What stands above each number. */
  readonly heads: readonly Head[]
  readonly rows: readonly (Head & { readonly counts: readonly Wording[] })[]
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
  /** Whether anybody wrote in its daybook. */
  readonly hasNotes: boolean
  /** How it is, and how much of what it is there for came today. */
  readonly says: Wording
  readonly top: ProjectTop
  /** How many of its things need a person, or null when none does. */
  readonly needs: Wording | null
  /** Whether each problem goes to an agent by itself. */
  readonly autofix: AutofixTold
  /** What was left out of its messages lately, or null when nothing was. */
  readonly leftOut: LeftOutTold | null
  /** How many reports of people are kept, or null when there is none. */
  readonly reported: string | null
  /** What needs a person, what goes on without one, and what is only counted. */
  readonly parts: readonly Part[]
  /** What should not have happened, by the hour, or null when nothing of that did. */
  readonly badly: WentBadly | null
  /** How long things take in it, or null where nobody tells. */
  readonly fast: HowFast | null
  /** Whether its pages are what it is there for, as those of a site are. */
  readonly isForItsPages: boolean
  /** The pages that people came for, or null where no page was visited lately. */
  readonly cameFor: CameFor | null
  /** What is done in it, or null where nothing but visits came lately. */
  readonly doings: Doings | null
  /** What changed lately, or null when nothing did, or nobody can tell yet. */
  readonly changed: ShortNews | null
  /** How what is measured there stands, or null where nothing is. */
  readonly measured: Wording | null
  /** Who comes back from one month to the next, or null until a whole month is over. */
  readonly months: { readonly says: Wording; readonly chart: readonly MonthColumn[] } | null
  /** Those that have something in them. */
  readonly tables: readonly Table[]
  /** When it last told something, and what cannot be told yet. */
  readonly foot: readonly Wording[]
}

type Who = News['users']

const ONE = { repositories: 'repository', visitors: 'visitor', visits: 'visit' } as const

const comeBack = (last: UsedIn, before: UsedIn | undefined, who: Who, now: number): Wording => {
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
  return rows.length === 0 ? [] : [{ name, heads, rows }]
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

/** As far as it is known who comes back. */
const monthsIn = (months: readonly UsedIn[], who: Who, now: number): ProjectPage['months'] => {
  const [last, before] = months
  if (last === undefined) return null
  const shown = months.slice(0, IN_THE_CHART)
  return {
    says: comeBack(last, before, who, now),
    // One month alone has nothing to be compared with.
    chart:
      shown.length < 2
        ? []
        : shown.map((one, nth) => columnOf(one, shown[nth + 1], who, now)).toReversed(),
  }
}

/** A problem of a site says on which pages it came, for many of them read alike. */
const withPages = (
  parts: readonly Part[],
  problems: readonly ProblemInNews[],
  names: WhatHappened['names'],
): readonly Part[] => {
  const nameOf = PageName.alone(names)
  const on = new Map(
    problems.flatMap(({ number, pages: [first, ...others] }) => {
      if (first === undefined) return []
      const more = others.length === 0 ? '' : ` and ${Count.of(others.length, 'other page')}`
      return [[number, `${nameOf(first.page)}${more}`] as const]
    }),
  )
  const told = (thing: Thing): Thing => {
    // What is no problem has no number, and came on no page.
    const its = on.get(Number(thing.number))
    return its === undefined ? thing : { ...thing, on: its }
  }
  return parts.map((part) => ({ ...part, things: part.things.map(told) }))
}

/** The states of a problem that nobody repaired yet. */
const UNREPAIRED = ['new', 'asking', 'back', 'waiting', 'in hand'] as const

export const ProjectPage = {
  /** The page at once, of a project that said all of it. */
  of: (project: string, whole: ProjectWhole, there: WhatHappened, clock: Clock): ProjectPage =>
    ProjectPage.begun(project, there, clock)(whole),

  /**
   * What happened there is most of the work, and needs nothing of how the project stands. So it is done
   * while the project still says that: docs/specs/004-interface-design/pages.md, "How fast".
   */
  begun: (
    project: string,
    there: WhatHappened,
    clock: Clock,
  ): ((whole: ProjectWhole) => ProjectPage) => {
    const its = Happenings.of(project, there, DAYS_LATELY, clock)
    const ofDay = onceAsked(() => Happenings.of(project, there, 1, clock))
    // What got worse since yesterday can be told long before a week can be held against another.
    const span = Stretch.atFirst(there.began, clock)
    const recent = span === DAYS_LATELY ? its : ofDay()
    const changed = ShortNews.of(recent)
    const lastHours = LastHours.in(there, clock)
    // Of what has visits or repositories too little comes in one day.
    const isForItsPages = typeof there.counts === 'string'
    const said = isForItsPages ? DAYS_LATELY : 1
    const cameIn = said === DAYS_LATELY ? its : ofDay()
    const fast = HowFast.of(its, there.names)
    const doings = Doings.of(there, clock, said)

    return (whole) => {
      const { news, onlyCounted } = whole
      const { users, lastMessage } = news
      const { months, weeks, days } = whole.usedOverTime
      const { parts, needYou } = Parts.of([{ project, news }], { most: MOST, isAlone: true }, clock)
      const badly = WentBadly.of(
        lastHours,
        {
          ...there,
          felt: news.pulse.felt,
          thereFor: VitalSaid.thereFor(its, news.pulse.vital.lately?.now ?? null),
        },
        clock,
        isForItsPages ? MOST_BAD_OF_SITE : undefined,
      )
      const top = ProjectTop.of(project, whole, its, clock, Parts.shownOf(parts))
      const problems = [...Object.values(news.problems), onlyCounted].flatMap(({ first }) => first)
      const unrepaired = UNREPAIRED.flatMap((state) => news.problems[state].first)
      const broken = Broken.by(
        unrepaired.map((one) => ({ ...one, pages: one.pages.map(({ page }) => page) })),
      )
      const cameFor = CameFor.of(cameIn, there.names, broken)
      return {
        project,
        hasNotes: whole.news.hasNotes,
        top,
        says: ProjectTop.says(project, top),
        needs: needYou === 0 ? null : Handover.needs(needYou),
        autofix: Autofix.of(whole.autofix),
        leftOut: LeftOutTold.of(news.leftOut, clock),
        reported: whole.reported === 0 ? null : `${Count.of(whole.reported, 'report')} from people`,
        parts: withPages(
          [...parts, ...Parts.onlyCounted(project, onlyCounted, clock)],
          problems,
          there.names,
        ),
        badly: badly !== null && badly.rows.length > 0 ? badly : null,
        fast,
        isForItsPages,
        cameFor,
        doings,
        changed,
        measured: news.measured && MeasuredShort.says(news.measured, clock),
        months: monthsIn(months, users, clock.now),
        tables: [
          ...tableOf('By the month', months, users, clock.now),
          ...tableOf('By the week', weeks, users, clock.now),
          ...waysIn(whole.ways, clock.now),
          ...tableOf('By the day', days, users, clock.now),
        ],
        foot: [
          // A silent one says so at the top, and of what is only measured none ever comes.
          ...(top.lane.health === 'silent' || lastMessage === null
            ? []
            : [Handover.lastCame(news, clock)]),
          ...(recent.isEarly && recent.all.length > 0
            ? [
                say`What changed is told once there is enough to compare: ${recent.stretch.canBeCompared}.`,
              ]
            : []),
          // Where an error came it would deny what stands at the top.
          ...(badly?.rows.length === 0 && top.lane.health === 'well'
            ? [say`Nothing went badly in 24 hours.`]
            : []),
          ...(months.length === 0 ? [say`Who comes back is told once a whole month is over.`] : []),
        ],
      }
    }
  },
} as const
