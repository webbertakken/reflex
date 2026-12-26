import type { News, ProblemState } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { Thing, type Found } from './thing.ts'
import { Usage } from './usage.ts'
import type { Wording } from './wording.ts'

/** How many things each part shows: docs/specs/004-interface-design/pages.md. */
const MOST = { Decide: 4, Check: 2, Look: 4 } as const

/** What a product answered, or null when it did not. */
export type Answer = { readonly product: string; readonly news: News | null }

export type Part = {
  readonly name: keyof typeof MOST
  readonly things: readonly Thing[]
  /** How many more there are, or null when these are all. */
  readonly more: Wording | null
}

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
  readonly usage: readonly Usage[]
}

type Told = { readonly product: string; readonly news: News }

/** Every problem in a state, of all products together, and how many there are. */
type InState = { readonly all: number; readonly first: readonly Found[] }

const isTold = (answer: Answer): answer is Told => answer.news !== null

const inState = (told: readonly Told[], state: ProblemState): InState => ({
  all: told.reduce((sum, { news }) => sum + news.problems[state].all, 0),
  first: told.flatMap(({ product, news }) =>
    news.problems[state].first.map((problem) => ({ product, problem })),
  ),
})

const costOf = ({ problem: { rate } }: Found): number => rate.errors / rate.during

const byCost = (one: Found, other: Found): number => costOf(other) - costOf(one)

/** The first of each state, then the second of each, and so on, as many as there is room for. */
const someOfEach = (states: readonly InState[], most: number): readonly Found[] => {
  const longest = Math.max(...states.map(({ first }) => first.length))
  const inRounds = Array.from({ length: longest }, (_, round) =>
    states.flatMap(({ first }) => first.slice(round, round + 1)),
  )
  const chosen = new Set(inRounds.flat().slice(0, most))

  return states.flatMap(({ first }) => first.filter((found) => chosen.has(found)))
}

const partOf = (name: Part['name'], things: readonly Thing[], all: number): Part[] => {
  const shown = things.slice(0, MOST[name])
  const more = all - shown.length

  if (all === 0) return []
  return [{ name, things: shown, more: more === 0 ? null : Handover.more(more, name !== 'Look') }]
}

const monthBefore = (now: number): string => {
  const date = new Date(now)
  const last = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1)
  return new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(last)
}

/** The handover: what needs a person, and what went on while they were away. */
export const FirstPage = {
  of: (answers: readonly Answer[], since: number, clock: Clock): FirstPage => {
    const told = answers.filter(isTold)
    const total = (count: (news: News) => number) =>
      told.reduce((sum, { news }) => sum + count(news), 0)

    const [fresh, asking, back] = [
      inState(told, 'new'),
      inState(told, 'asking'),
      inState(told, 'back'),
    ]
    const goesOn = (['proven', 'repaired', 'in hand', 'waiting'] as const).map((state) =>
      inState(told, state),
    )
    const trusts = told.flatMap(({ product, news }) =>
      news.trusts.map((asked) => Thing.ofTrust(product, asked)),
    )

    const toDecide = [...fresh.first, ...asking.first].toSorted(byCost)
    const decide = fresh.all + asking.all + trusts.length
    const goOn = goesOn.reduce((sum, { all }) => sum + all, 0)
    const messages = told.flatMap(({ news: { lastMessage } }) => lastMessage ?? [])

    const { headline, below } = Handover.opening(
      {
        since,
        lastMessage: messages.length === 0 ? null : Math.max(...messages),
        needYou: decide + back.all,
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
      parts: [
        ...partOf(
          'Decide',
          [...toDecide.map((found) => Thing.toDecide(found, clock)), ...trusts],
          decide,
        ),
        ...partOf(
          'Check',
          back.first.toSorted(byCost).map((found) => Thing.toCheck(found, clock)),
          back.all,
        ),
        ...partOf(
          'Look',
          someOfEach(goesOn, MOST.Look).map((found) => Thing.toLookAt(found, clock)),
          goOn,
        ),
      ],
      month: monthBefore(clock.now),
      usage: told.map(({ product, news }) => Usage.of(product, news)),
    }
  },
} as const
