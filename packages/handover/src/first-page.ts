import { Day } from '@reflex/counting'
import type { News } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { Parts, type Part, type Told } from './parts.ts'
import { Times } from './times.ts'
import { Usage } from './usage.ts'
import type { Wording } from './wording.ts'

/** How many things each part shows: docs/specs/004-interface-design/pages.md. */
const MOST = { Decide: 4, Check: 2, Look: 4 } as const

/** What a product answered, or null when it did not. */
export type Answer = { readonly product: string; readonly news: News | null }

export type FirstPage = {
  readonly headline: Wording
  readonly below: Wording
  readonly since: Wording
  /** From when on this person was away. */
  readonly away: number
  readonly now: number
  /** One for each product that did not answer. */
  readonly silent: readonly Wording[]
  /** Only those that have something in them. */
  readonly parts: readonly Part[]
  /** The last whole month, such as November. */
  readonly month: string
  /** The same as its facts are addressed by, such as 2026-11. */
  readonly monthAt: string
  readonly usage: readonly Usage[]
}

const isTold = (answer: Answer): answer is Told => answer.news !== null

/** The handover: what needs a person, and what went on while they were away. */
export const FirstPage = {
  of: (answers: readonly Answer[], since: number, clock: Clock): FirstPage => {
    const told = answers.filter(isTold)
    const total = (count: (news: News) => number) =>
      told.reduce((sum, { news }) => sum + count(news), 0)

    const { parts, needYou, goOn } = Parts.of(told, { most: MOST, isAlone: false }, clock)
    const messages = told.flatMap(({ news: { lastMessage } }) => lastMessage ?? [])

    const lastMonth = Day.month(Day.of(new Date(clock.now))) - 1
    const { headline, below } = Handover.opening(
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
    return {
      headline,
      below,
      since: Handover.since(since, clock),
      away: since,
      now: clock.now,
      silent: answers
        .filter((answer) => !isTold(answer))
        .map(({ product }) => Handover.silent(product)),
      parts,
      month: Times.name({ month: lastMonth }, clock.now),
      monthAt: Day.monthToText(lastMonth),
      usage: told.map(({ product, news }) => Usage.of(product, news)),
    }
  },
} as const
