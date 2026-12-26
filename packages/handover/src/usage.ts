import type { News } from '@reflex/ledger'
import { Count } from './count.ts'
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

/** As in `about 9,655 projects`, of which the number is a fact. */
const users = (by: number, one: string, about = ''): Wording => {
  const [count = '', ...unit] = Count.of(by, one).split(' ')
  return say`${fact('used', `${about}${count}`)} ${unit.join(' ')}`
}

/** A share that is worked out can be a little more than all of them. */
const inPercent = (share: number): string =>
  `${Math.round(100 * Math.min(Math.max(share, 0), 1))} %`

export const Usage = {
  of: (product: string, { users: who, used }: News): Usage => {
    if (used === null) {
      return { product, by: say`no whole month yet`, cameBack: NOT_KNOWN, threeMonths: NOT_KNOWN }
    }

    const { by, cameBack, threeMonths } = used
    if (who === 'visits') {
      const visits = by === null ? NOT_KNOWN : users(by, 'visit')
      return { product, by: visits, cameBack: NOT_ASKED, threeMonths: NOT_ASKED }
    }

    // Projects are worked out from shared numbers, and visitors are counted.
    const [about, one] = who === 'projects' ? ['about ', 'project'] : ['', 'visitor']
    return {
      product,
      by: by === null ? NOT_KNOWN : users(Math.round(by), one, about),
      cameBack: cameBack === null ? NOT_KNOWN : say`${fact('came back', inPercent(cameBack))}`,
      threeMonths:
        threeMonths === null
          ? NOT_KNOWN
          : say`${fact('three months', `${about}${Count.inDigits(Math.round(threeMonths))}`)}`,
    }
  },
} as const
