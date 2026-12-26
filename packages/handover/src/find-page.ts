import { FactAt, type FoundHere } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Fact } from './fact.ts'
import { Handover } from './handover.ts'
import { Thing } from './thing.ts'
import { Times } from './times.ts'
import { say, type Wording } from './wording.ts'

/** How many problems and how many events are shown, of all products together. */
const MOST = 8

/** What a product has by the words that are left once its own name is taken out, or null when it did not answer. */
export type FoundIn = { readonly product: string; readonly found: FoundHere | null }

/** An event that was found, as in `build end badly`, and where its fact is. */
export type FoundEvent = {
  readonly product: string
  readonly at: string
  readonly name: string
  readonly says: Wording
}

/** What some words mean: docs/specs/004-interface-design/parts.md, "Find". */
export type FindPage = {
  /** What was asked for, as it was written. */
  readonly asked: string
  readonly says: Wording
  readonly products: readonly { readonly product: string; readonly says: Wording }[]
  readonly problems: readonly Thing[]
  readonly events: readonly FoundEvent[]
  /** How much there is besides, or null when this is all. */
  readonly more: Wording | null
  /** One for each product that did not answer. */
  readonly silent: readonly Wording[]
}

type Told = { readonly product: string; readonly found: FoundHere }

const isTold = (one: FoundIn): one is Told => one.found !== null

/** An address is found like words are, so that `harbour/51` leads there as well. */
const wordsOf = (asked: string): readonly string[] =>
  asked
    .toLowerCase()
    .split(/[\s/]+/)
    .filter((word) => word !== '')

const isInName = (product: string) => (word: string) => product.includes(word)

const headline = (asked: string, all: number): Wording => {
  if (wordsOf(asked).length === 0) return say`Find a product, a problem or an event.`
  const its = `"${asked.trim()}"`
  return all === 0 ? say`Nothing found for ${its}.` : say`${Count.inDigits(all)} found for ${its}.`
}

const costOf = ({ rate }: FoundHere['problems']['first'][number]): number =>
  rate.errors / rate.during

const problemsIn = (told: readonly Told[], words: readonly string[], clock: Clock) =>
  told
    .flatMap(({ product, found }) => found.problems.first.map((problem) => ({ product, problem })))
    .toSorted((one, other) => {
      const isIt = ({ problem }: typeof one) => Number(words.includes(String(problem.number)))
      return isIt(other) - isIt(one) || costOf(other.problem) - costOf(one.problem)
    })
    .slice(0, MOST)
    .map((found) => {
      // It is only shown the way: what can be done about it is on its own page.
      const { choices: _, ...thing } = Thing.whole(found, clock)
      return thing
    })

const eventsIn = (told: readonly Told[], clock: Clock): readonly FoundEvent[] =>
  told
    .flatMap(({ product, found }) => found.events.first.map((one) => ({ product, ...one })))
    .toSorted((one, other) => other.count - one.count)
    .slice(0, MOST)
    .map(({ product, event, period, count }) => {
      const fact = { ...period, name: 'happened', event } as const
      const many = Fact.part(fact, Fact.says(fact, count, 'visits'))
      return {
        product,
        at: `${product}/${FactAt.address(fact)}`,
        name: event.join(' '),
        says: say`It happened ${many} ${Times.within(period, clock.now)}.`,
      }
    })

export const FindPage = {
  most: MOST,

  /** The words that something within a product has to have, when these are asked for. */
  within: (product: string, asked: string): readonly string[] => {
    const isIn = isInName(product)
    return wordsOf(asked).filter((word) => !isIn(word))
  },

  of: (asked: string, answers: readonly FoundIn[], clock: Clock): FindPage => {
    const words = wordsOf(asked)
    const told = answers.filter(isTold)
    // Without a word there is nothing to go by, but for which products there are.
    const within = words.length === 0 ? [] : told

    const products = told.filter(
      ({ product }) => words.length === 0 || words.some(isInName(product)),
    )
    const [problems, events] = [problemsIn(within, words, clock), eventsIn(within, clock)]
    const all =
      products.length +
      within.reduce((sum, { found }) => sum + found.problems.all + found.events.all, 0)
    const more = all - products.length - problems.length - events.length
    return {
      asked,
      says: headline(asked, all),
      products: products.map(({ product, found }) => ({
        product,
        says: Handover.lastCame(found.lastMessage, clock),
      })),
      problems,
      events,
      more: more === 0 ? null : say`${Count.inDigits(more)} more. Another word makes them fewer.`,
      silent: answers
        .filter((one) => !isTold(one))
        .map(({ product }) => Handover.didNotAnswer(product)),
    }
  },
} as const
