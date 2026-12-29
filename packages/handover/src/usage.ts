import type { News, Used } from '@reflex/ledger'
import { Fact } from './fact.ts'
import { fact } from './handover.ts'
import { say, type Wording } from './wording.ts'

/** Who used a project in one time, in the words of the page. */
export type UsageIn = {
  readonly by: Wording
  readonly fresh: Wording
  readonly cameBack: Wording
  readonly threeMonths: Wording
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
