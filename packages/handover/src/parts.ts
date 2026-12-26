import type { News, ProblemInNews, ProblemsInState, ProblemState, WhyState } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { Thing, type Found, type FoundWhy } from './thing.ts'
import type { Wording } from './wording.ts'

/** What a person does with the things under it: docs/specs/004-interface-design/pages.md. */
export type PartName = 'Decide' | 'Check' | 'Look' | 'Only counted'

export type Part = {
  readonly name: PartName
  readonly things: readonly Thing[]
  /** How many more there are, or null when these are all. */
  readonly more: Wording | null
}

/** What a product that answered told. */
export type Told = { readonly product: string; readonly news: News }

/** How many things each part shows, and whether the page is that of a product alone. */
type Room = {
  readonly most: { readonly [name in Exclude<PartName, 'Only counted'>]: number }
  readonly isAlone: boolean
}

/** How many things of a part one product has. */
export type HowMany = { readonly product: string; readonly count: number }

/** Everything in a state, of all products together, and how many each of them has. */
type InState<One> = { readonly all: readonly HowMany[]; readonly first: readonly One[] }

type Things = InState<Thing>

const inState = (told: readonly Told[], state: ProblemState): InState<Found> => ({
  all: told.map(({ product, news }) => ({ product, count: news.problems[state].all })),
  first: told.flatMap(({ product, news }) =>
    news.problems[state].first.map((problem) => ({ product, problem })),
  ),
})

const whysIn = (told: readonly Told[], state: WhyState): InState<FoundWhy> => ({
  all: told.map(({ product, news }) => ({ product, count: news.whys[state].all })),
  first: told.flatMap(({ product, news: { users, whys } }) =>
    whys[state].first.map((why) => ({ product, users, why })),
  ),
})

const trustsIn = (told: readonly Told[]): Things => ({
  all: told.map(({ product, news }) => ({ product, count: news.trusts.length })),
  first: told.flatMap(({ product, news }) =>
    news.trusts.map((asked) => Thing.ofTrust(product, asked)),
  ),
})

const drawn = <One>({ all, first }: InState<One>, draw: (one: One) => Thing): Things => ({
  all,
  first: first.map(draw),
})

const sumOf = (all: readonly HowMany[]): number => all.reduce((sum, { count }) => sum + count, 0)

const allOf = (states: readonly Things[]): readonly HowMany[] => states.flatMap(({ all }) => all)

const costOf = ({ rate }: ProblemInNews): number => rate.errors / rate.during

const byCost = (one: Found, other: Found): number => costOf(other.problem) - costOf(one.problem)

/** The first of each state, then the second of each, and so on, as many as there is room for. */
const someOfEach = (states: readonly Things[], most: number): readonly Thing[] => {
  const longest = Math.max(...states.map(({ first }) => first.length))
  const inRounds = Array.from({ length: longest }, (_, round) =>
    states.flatMap(({ first }) => first.slice(round, round + 1)),
  )
  const chosen = new Set(inRounds.flat().slice(0, most))

  return states.flatMap(({ first }) => first.filter((thing) => chosen.has(thing)))
}

/** How many of each product are not shown, in the order of the products. */
const leftOut = (all: readonly HowMany[], shown: readonly Thing[]): readonly HowMany[] =>
  [...Map.groupBy(all, ({ product }) => product)].flatMap(([product, counts]) => {
    const count = sumOf(counts) - shown.filter((thing) => thing.product === product).length
    return count === 0 ? [] : [{ product, count }]
  })

const partOf = (
  name: PartName,
  shown: readonly Thing[],
  all: readonly HowMany[],
  tellsMore: typeof Handover.moreAt,
): Part[] => {
  const left = leftOut(all, shown)
  if (sumOf(all) === 0) return []
  return [{ name, things: shown, more: left.length === 0 ? null : tellsMore(name, left) }]
}

/** On its own page a product is not named. */
const moreHere: typeof Handover.moreAt = (name, left) => Handover.more(name, sumOf(left))

/** What needs a person and what goes on without one. */
export const Parts = {
  /** Of one product on its own page, or of all of them on the first. */
  of: (told: readonly Told[], { most, isAlone }: Room, clock: Clock) => {
    const tellsMore = isAlone ? moreHere : Handover.moreAt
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
    const [wondering, trusts] = [whys('asking'), trustsIn(told)]

    const problems = [...fresh.first, ...asking.first].toSorted(byCost)
    const toDecide = [
      ...problems.map((found) => Thing.toDecide(found, clock)),
      ...wondering.first,
      ...trusts.first,
    ]
    const toCheck = back.first.toSorted(byCost).map((found) => Thing.toCheck(found, clock))
    const [decide, goOn] = [
      [...fresh.all, ...asking.all, ...wondering.all, ...trusts.all],
      allOf(goesOn),
    ]
    return {
      needYou: sumOf(decide) + sumOf(back.all),
      goOn: sumOf(goOn),
      parts: [
        ...partOf('Decide', toDecide.slice(0, most.Decide), decide, tellsMore),
        ...partOf('Check', toCheck.slice(0, most.Check), back.all, tellsMore),
        ...partOf('Look', someOfEach(goesOn, most.Look), goOn, tellsMore),
      ],
    }
  },

  /** What nobody is asked to repair, as a part of its own. */
  onlyCounted: (product: string, { all, first }: ProblemsInState, clock: Clock): readonly Part[] =>
    partOf(
      'Only counted',
      first.map((problem) => Thing.onlyCounted({ product, problem }, clock)),
      [{ product, count: all }],
      moreHere,
    ),
} as const
