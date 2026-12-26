import { Period } from '@reflex/counting'

/** What is told of a problem, and what of who used a product in a month, a week or a day. */
const NAMES = {
  problem: ['errors', 'versions', 'rate', 'runs', 'expected', 'after-repair'],
  period: ['used', 'new', 'came-back', 'three-months'],
} as const

export type FactOfProblem = {
  readonly problem: number
  readonly name: (typeof NAMES)['problem'][number]
}

export type FactOfUse = Period & { readonly name: (typeof NAMES)['period'][number] }

/** A fact of a product that can be asked after: docs/specs/004-interface-design/parts.md, "A fact". */
export type FactAt = FactOfProblem | FactOfUse

const PROBLEM = /^[1-9]\d{0,14}$/

const nameIn = <const Name extends string>(names: readonly Name[], name: string): Name | null =>
  names.find((one) => one === name) ?? null

export const FactAt = {
  names: NAMES,

  /** As in `51/errors`, `2026-11/used` and `2026-W48/new`. Null for what is the address of no fact. */
  read: (address: string): FactAt | null => {
    const [within = '', said = '', ...more] = address.split('/')
    if (more.length > 0) return null

    if (PROBLEM.test(within)) {
      const name = nameIn(NAMES.problem, said)
      return name && { problem: Number(within), name }
    }

    const [name, period] = [nameIn(NAMES.period, said), Period.fromText(within)]
    if (name === null || period === null) return null
    // Nobody comes for the third month in a row in a week.
    return name === 'three-months' && !('month' in period) ? null : { ...period, name }
  },

  address: (fact: FactAt): string =>
    'problem' in fact ? `${fact.problem}/${fact.name}` : `${Period.toText(fact)}/${fact.name}`,
} as const
