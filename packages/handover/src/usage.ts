import type { News } from '@reflex/ledger'
import { Count } from './count.ts'

/** Who used a product in the last whole month, in the words of the page. */
export type Usage = {
  readonly product: string
  readonly by: string
  readonly cameBack: string
  readonly threeMonths: string
}

const NOT_ASKED = 'not asked there'
const NOT_KNOWN = 'not known'

/** A share that is worked out can be a little more than all of them. */
const inPercent = (share: number): string =>
  `${Math.round(100 * Math.min(Math.max(share, 0), 1))} %`

export const Usage = {
  of: (product: string, { users, used }: News): Usage => {
    if (used === null) {
      return { product, by: 'no whole month yet', cameBack: NOT_KNOWN, threeMonths: NOT_KNOWN }
    }

    const { by, cameBack, threeMonths } = used
    if (users === 'visits') {
      const visits = by === null ? NOT_KNOWN : Count.of(by, 'visit')
      return { product, by: visits, cameBack: NOT_ASKED, threeMonths: NOT_ASKED }
    }

    // Projects are worked out from shared numbers, and visitors are counted.
    const [about, one] = users === 'projects' ? ['about ', 'project'] : ['', 'visitor']
    return {
      product,
      by: by === null ? NOT_KNOWN : `${about}${Count.of(Math.round(by), one)}`,
      cameBack: cameBack === null ? NOT_KNOWN : inPercent(cameBack),
      threeMonths:
        threeMonths === null ? NOT_KNOWN : `${about}${Count.inDigits(Math.round(threeMonths))}`,
    }
  },
} as const
