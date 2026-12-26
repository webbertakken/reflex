import type { News } from '@reflex/ledger'
import { Fact } from './fact.ts'
import { fact } from './handover.ts'
import { say, type Wording } from './wording.ts'

/** Who used a product in the last whole month, in the words of the page. */
export type Usage = {
  readonly product: string
  readonly by: Wording
  readonly cameBack: Wording
  readonly threeMonths: Wording
}

const NOT_ASKED = say`not asked there`
const NOT_KNOWN = say`not known`

/** As in `about 9,655 projects`: the number, and what it counts. */
const parted = (says: string): readonly [string, string] => {
  const at = says.lastIndexOf(' ')
  return [says.slice(0, at), says.slice(at + 1)]
}

export const Usage = {
  of: (product: string, { users: who, used }: News): Usage => {
    if (used === null) {
      return { product, by: say`no whole month yet`, cameBack: NOT_KNOWN, threeMonths: NOT_KNOWN }
    }

    const says = (name: 'used' | 'came-back' | 'three-months', value: number | null) =>
      value === null ? null : Fact.says({ name }, value, who)
    const [by, cameBack, threeMonths] = [
      says('used', used.by),
      says('came-back', used.cameBack),
      says('three-months', used.threeMonths),
    ]
    const [count, unit] = parted(by ?? '')
    const [inARow] = parted(threeMonths ?? '')
    const isAsked = who !== 'visits'
    const unknown = isAsked ? NOT_KNOWN : NOT_ASKED
    return {
      product,
      by: by === null ? NOT_KNOWN : say`${fact('used', count)} ${unit}`,
      cameBack: cameBack === null ? unknown : say`${fact('came-back', cameBack)}`,
      threeMonths: threeMonths === null ? unknown : say`${fact('three-months', inARow)}`,
    }
  },
} as const
