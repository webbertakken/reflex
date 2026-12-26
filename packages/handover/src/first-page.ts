import { Day } from '@reflex/counting'
import type { News, ProblemState, WhyState } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { Thing, type Found, type FoundWhy } from './thing.ts'
import { Times } from './times.ts'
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
  /** The same as its facts are addressed by, such as 2026-11. */
  readonly monthAt: string
  readonly usage: readonly Usage[]
}

type Told = { readonly product: string; readonly news: News }

/** Everything in a state, of all products together, and how many there are. */
type InState<One> = { readonly all: number; readonly first: readonly One[] }

const isTold = (answer: Answer): answer is Told => answer.news !== null

const inState = (told: readonly Told[], state: ProblemState): InState<Found> => ({
  all: told.reduce((sum, { news }) => sum + news.problems[state].all, 0),
  first: told.flatMap(({ product, news }) =>
    news.problems[state].first.map((problem) => ({ product, problem })),
  ),
})

const whysIn = (told: readonly Told[], state: WhyState): InState<FoundWhy> => ({
  all: told.reduce((sum, { news }) => sum + news.whys[state].all, 0),
  first: told.flatMap(({ product, news: { users, whys } }) =>
    whys[state].first.map((why) => ({ product, users, why })),
  ),
})

const drawn = <One>({ all, first }: InState<One>, draw: (one: One) => Thing): InState<Thing> => ({
  all,
  first: first.map(draw),
})

const costOf = ({ problem: { rate } }: Found): number => rate.errors / rate.during

const byCost = (one: Found, other: Found): number => costOf(other) - costOf(one)

/** The first of each state, then the second of each, and so on, as many as there is room for. */
const someOfEach = (states: readonly InState<Thing>[], most: number): readonly Thing[] => {
  const longest = Math.max(...states.map(({ first }) => first.length))
  const inRounds = Array.from({ length: longest }, (_, round) =>
    states.flatMap(({ first }) => first.slice(round, round + 1)),
  )
  const chosen = new Set(inRounds.flat().slice(0, most))

  return states.flatMap(({ first }) => first.filter((thing) => chosen.has(thing)))
}

const partOf = (name: Part['name'], things: readonly Thing[], all: number): Part[] => {
  const shown = things.slice(0, MOST[name])
  const more = all - shown.length

  if (all === 0) return []
  return [{ name, things: shown, more: more === 0 ? null : Handover.more(more, name !== 'Look') }]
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
    const whys = (state: WhyState) =>
      drawn(whysIn(told, state), (found) => Thing.ofWhy(found, clock))
    const goesOn = [
      whys('answered'),
      ...(['proven', 'repaired', 'in hand', 'waiting'] as const).map((state) =>
        drawn(inState(told, state), (found) => Thing.toLookAt(found, clock)),
      ),
      whys('in hand'),
      whys('waiting'),
    ]
    const wondering = whys('asking')
    const trusts = told.flatMap(({ product, news }) =>
      news.trusts.map((asked) => Thing.ofTrust(product, asked)),
    )

    const toDecide = [...fresh.first, ...asking.first].toSorted(byCost)
    const decide = fresh.all + asking.all + wondering.all + trusts.length
    const goOn = goesOn.reduce((sum, { all }) => sum + all, 0)
    const messages = told.flatMap(({ news: { lastMessage } }) => lastMessage ?? [])

    const lastMonth = Day.month(Day.of(new Date(clock.now))) - 1
    const { headline, below } = Handover.opening(
      {
        since,
        isSilent: told.length === 0 && answers.length > 0,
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
          [...toDecide.map((found) => Thing.toDecide(found, clock)), ...wondering.first, ...trusts],
          decide,
        ),
        ...partOf(
          'Check',
          back.first.toSorted(byCost).map((found) => Thing.toCheck(found, clock)),
          back.all,
        ),
        ...partOf('Look', someOfEach(goesOn, MOST.Look), goOn),
      ],
      month: Times.name({ month: lastMonth }, clock.now),
      monthAt: Day.monthToText(lastMonth),
      usage: told.map(({ product, news }) => Usage.of(product, news)),
    }
  },
} as const
