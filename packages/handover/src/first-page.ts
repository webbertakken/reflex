import type { News } from '@reflex/ledger'
import { Autofix } from './autofix.ts'
import { Beginning } from './beginning.ts'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { Lane } from './lane.ts'
import { LeftOutTold } from './left-out-told.ts'
import { MessagesOfMonth } from './messages-of-month.ts'
import { Parts, type Part, type Told } from './parts.ts'
import type { Wording } from './wording.ts'

/** How many things each part shows: docs/specs/004-interface-design/pages.md. */
const MOST = { Decide: 4, 'Can wait': 4, Look: 6 } as const

/** What a project answered, or null when it did not. */
export type Answer = {
  readonly project: string
  /** How many messages it may tell in a month. */
  readonly most?: number
  readonly news: News | null
  /** Whether it did not because its new version is being put in place. */
  readonly isRenewing?: boolean
}

export type FirstPage = {
  readonly headline: Wording
  readonly below: Wording
  readonly since: Wording
  /** From when on this person was away. */
  readonly away: number
  readonly now: number
  /** One for each project that told nearly all messages that it may in this month. */
  readonly nearing: readonly Wording[]
  /** How each project is, what needs a look first. */
  readonly lanes: readonly Lane[]
  /** At which of them each problem goes to an agent by itself, or null where nothing came yet. */
  readonly autofix: Wording | null
  /** One for each that told a word which is on no list. */
  readonly leftOut: readonly Wording[]
  /** Only those that have something in them. */
  readonly parts: readonly Part[]
  /** What somebody at home hands to an agent for their first project, or null once there is one. */
  readonly begins: Beginning | null
  /** Where the daybook of all of them is, or of the only one. Null until somebody wrote in it. */
  readonly daybook: string | null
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

    const { parts, needYou, canWait } = Parts.of(told, { most: MOST, isAlone: false }, clock)
    const messages = told.flatMap(({ news: { lastMessage } }) => lastMessage ?? [])

    // A project that only has notes says nothing of how it is.
    const lanes = answers
      .filter(({ news }) => news?.hasOnlyNotes !== true)
      .map(({ project, news, isRenewing }) =>
        isRenewing
          ? Lane.renewed(project)
          : Lane.inShort(Lane.of(project, news, clock, Parts.askedOf(parts, project))),
      )
    const begins =
      home !== null && answers.length === 0
        ? Beginning.next({ origin: home, account: null, clock }, false)
        : null
    const opening = Handover.opening(
      {
        isSilent: told.length === 0 && answers.length > 0,
        lastMessage: messages.length === 0 ? null : Math.max(...messages),
        needYou,
        canWait,
        health: Lane.together(lanes),
        came: total(({ came }) => came),
        working: total(
          ({ problems, whys, reports }) =>
            problems['in hand'].all + whys['in hand'].all + reports['in hand'].all,
        ),
        proven: told.map(({ project, news }) => ({ project, count: news.proven })),
        failed: told.map(({ project, news }) => ({ project, count: news.failed })),
      },
      clock,
    )
    const { headline, below } =
      begins === null ? opening : { headline: begins.says, below: begins.below }
    return {
      headline,
      below,
      since: Handover.since(since, clock),
      away: since,
      now: clock.now,
      nearing: told
        .map(({ project, most = Infinity, news }) =>
          MessagesOfMonth.nearing(project, news.messages, most, clock),
        )
        .filter((one) => one !== null),
      lanes: Lane.inOrder(lanes),
      daybook: !told.some(({ news }) => news.hasNotes)
        ? null
        : answers.length === 1
          ? `/${String(answers[0]?.project)}/days`
          : '/_/days',
      autofix: Autofix.together(told),
      leftOut: LeftOutTold.together(told, clock),
      parts,
      begins,
    }
  },
} as const
