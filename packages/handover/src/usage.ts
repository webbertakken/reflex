import type { News, Used } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Fact } from './fact.ts'
import { fact } from './handover.ts'
import { MeasuredShort } from './measured-short.ts'
import { say, type Wording } from './wording.ts'

/** Who used a project in one time, in the words of the page. */
export type UsageIn = {
  readonly by: Wording
  readonly fresh: Wording
  readonly cameBack: Wording
  readonly threeMonths: Wording
}

/** The same of the last whole month, for the first page. */
export type Usage = Omit<UsageIn, 'fresh'> & {
  readonly project: string
  /** When it last told anything, as in `40 seconds ago`, or null when it never did. */
  readonly last: string | null
  /** How what is measured there stands, as in `5 of 38 over`, or null where nothing is. */
  readonly measured: string | null
}

const NOT_ASKED = say`not asked there`
const NOT_KNOWN = say`not known`

/** As in `about 9,655 repositories`: the number, and what it counts. */
const parted = (says: string): readonly [string, string] => {
  const at = says.lastIndexOf(' ')
  return [says.slice(0, at), says.slice(at + 1)]
}

/** What each number of a time says, or why there is none. */
export const usageIn = (used: Used, who: News['users']): UsageIn => {
  const says = (name: 'used' | 'new' | 'came-back' | 'three-months', value: number | null) =>
    value === null ? null : Fact.says({ name }, value, who)
  const alone = (name: 'new' | 'three-months', value: number | null): Wording | null => {
    const [count] = parted(says(name, value) ?? '')
    return value === null ? null : say`${fact(name, count)}`
  }

  const [by, cameBack] = [says('used', used.by), says('came-back', used.cameBack)]
  const [count, unit] = parted(by ?? '')
  const unknown = who === 'visits' ? NOT_ASKED : NOT_KNOWN
  return {
    by: by === null ? NOT_KNOWN : say`${fact('used', count)} ${unit}`,
    fresh: alone('new', used.fresh) ?? unknown,
    cameBack: cameBack === null ? unknown : say`${fact('came-back', cameBack)}`,
    threeMonths: alone('three-months', used.threeMonths) ?? unknown,
  }
}

export const Usage = {
  of: (
    project: string,
    { users, used, lastMessage, measured: counts }: News,
    clock: Clock,
  ): Usage => {
    const measured = counts && MeasuredShort.count(counts)
    const last = lastMessage === null ? null : clock.ago(lastMessage)
    if (used === null) {
      const by = say`no whole month yet`
      return { project, by, cameBack: NOT_KNOWN, threeMonths: NOT_KNOWN, last, measured }
    }
    const { by, cameBack, threeMonths } = usageIn(used, users)
    return { project, by, cameBack, threeMonths, last, measured }
  },
} as const
