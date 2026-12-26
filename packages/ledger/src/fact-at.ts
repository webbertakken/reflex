import { Day } from '@reflex/counting'

/** What is told of a problem, and what of who used a product in a month. */
const NAMES = {
  problem: ['errors', 'versions', 'rate', 'runs', 'expected', 'after-repair'],
  month: ['used', 'came-back', 'three-months'],
} as const

export type FactOfProblem = {
  readonly problem: number
  readonly name: (typeof NAMES)['problem'][number]
}

export type FactOfMonth = {
  readonly month: number
  readonly name: (typeof NAMES)['month'][number]
}

/** A fact of a product that can be asked after: docs/specs/004-interface-design/parts.md, "A fact". */
export type FactAt = FactOfProblem | FactOfMonth

const PROBLEM = /^[1-9]\d{0,14}$/

const nameIn = <const Name extends string>(names: readonly Name[], name: string): Name | null =>
  names.find((one) => one === name) ?? null

export const FactAt = {
  names: NAMES,

  /** As in `51/errors` and `2026-11/used`. Null for what is the address of no fact. */
  read: (address: string): FactAt | null => {
    const [within = '', said = '', ...more] = address.split('/')
    if (more.length > 0) return null

    if (PROBLEM.test(within)) {
      const name = nameIn(NAMES.problem, said)
      return name && { problem: Number(within), name }
    }

    const [name, first] = [nameIn(NAMES.month, said), Day.fromText(`${within}-01`)]
    return name && first !== null ? { month: Day.month(first), name } : null
  },

  address: (fact: FactAt): string =>
    'problem' in fact
      ? `${fact.problem}/${fact.name}`
      : `${Day.monthToText(fact.month)}/${fact.name}`,
} as const
