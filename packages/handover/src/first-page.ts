import { Day } from '@reflex/counting'
import type { News } from '@reflex/ledger'
import { Begins } from './begins.ts'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { MeasuredShort } from './measured-short.ts'
import { MessagesOfMonth } from './messages-of-month.ts'
import { Parts, type Part, type Told } from './parts.ts'
import { Times } from './times.ts'
import { Usage } from './usage.ts'
import { say, type Wording } from './wording.ts'

/** How many things each part shows: docs/specs/004-interface-design/pages.md. */
const MOST = { Decide: 4, Check: 2, Look: 4 } as const

/** What a project answered, or null when it did not. */
export type Answer = {
  readonly project: string
  /** How many messages it may tell in a month. */
  readonly most?: number
  readonly news: News | null
}

export type FirstPage = {
  readonly headline: Wording
  readonly below: Wording
  readonly since: Wording
  /** From when on this person was away. */
  readonly away: number
  readonly now: number
  /** One for each project that did not answer. */
  readonly silent: readonly Wording[]
  /** One for each project that told nearly all messages that it may in this month. */
  readonly nearing: readonly Wording[]
  /** Only those that have something in them. */
  readonly parts: readonly Part[]
  /** The last whole month, such as November. */
  readonly month: string
  /** The same as its facts are addressed by, such as 2026-11. */
  readonly monthAt: string
  readonly usage: readonly Usage[]
  /** What stands in the place of who used them while no project has a whole month behind it, or null. */
  readonly early: Wording | null
  /** What somebody at home hands to an agent for their first project, or null once there is one. */
  readonly begins: string | null
}

/** What it says at home while there is no project. */
const BEFORE_THE_FIRST = {
  headline: say`No project yet.`,
  below: say`An agent sets up the first one, with a few words of yours.`,
}

const isTold = (answer: Answer): answer is Answer & Told => answer.news !== null

/** The handover: what needs a person, and what went on while they were away. */
export const FirstPage = {
  /** At home it is told where that is, for there the first project begins at this page. */
  of: (
    answers: readonly Answer[],
    since: number,
    clock: Clock,
    home: string | null = null,
  ): FirstPage => {
    const told = answers.filter(isTold)
    const total = (count: (news: News) => number) =>
      told.reduce((sum, { news }) => sum + count(news), 0)

    const { parts, needYou, goOn } = Parts.of(told, { most: MOST, isAlone: false }, clock)
    const messages = told.flatMap(({ news: { lastMessage } }) => lastMessage ?? [])

    const lastMonth = Day.month(Day.of(new Date(clock.now))) - 1
    const begins = home !== null && answers.length === 0 ? Begins.project(home, null) : null
    const opening = Handover.opening(
      {
        since,
        isSilent: told.length === 0 && answers.length > 0,
        lastMessage: messages.length === 0 ? null : Math.max(...messages),
        needYou,
        goOn,
        came: total(({ came }) => came),
        proven: total(({ proven }) => proven),
        failed: total(({ failed }) => failed),
      },
      clock,
    )
    const measured = MeasuredShort.came(
      told.flatMap(({ project, news }) =>
        news.measured === null ? [] : [{ project, measured: news.measured }],
      ),
    )
    const { headline, below } = begins === null ? opening : BEFORE_THE_FIRST
    return {
      headline,
      below: measured === null ? below : say`${below} ${measured}`,
      since: Handover.since(since, clock),
      away: since,
      now: clock.now,
      silent: answers
        .filter((answer) => !isTold(answer))
        .map(({ project }) => Handover.silent(project)),
      nearing: told
        .map(({ project, most = Infinity, news }) =>
          MessagesOfMonth.nearing(project, news.messages, most, clock),
        )
        .filter((one) => one !== null),
      parts,
      month: Times.name({ month: lastMonth }, clock.now),
      monthAt: Day.monthToText(lastMonth),
      usage: told.map(({ project, news }) => Usage.of(project, news, clock)),
      early:
        told.length > 0 && told.every(({ news }) => news.used === null)
          ? say`Who used them is told once a whole month is over.`
          : null,
      begins,
    }
  },
} as const
