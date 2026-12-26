import {
  type FactNow,
  type FactOfMonth,
  type FactOfProblem,
  type News,
  type WhyNow,
} from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Fact } from './fact.ts'
import { fact, Handover } from './handover.ts'
import { Months } from './months.ts'
import { say, type Part, type Wording } from './wording.ts'

const ofProblem = (its: Part, value: number): Readonly<Record<FactOfProblem['name'], Wording>> => ({
  errors: say`Why ${its}?`,
  versions: say`Why from ${its}?`,
  rate: say`Why ${its}?`,
  runs: say`Why no error in ${its}?`,
  expected: say`Why ${Math.round(value) === 1 ? 'was' : 'were'} ${its} expected?`,
  'after-repair': say`Why ${its} after the repair?`,
})

const ofMonth = (its: Part, month: string): Readonly<Record<FactOfMonth['name'], Wording>> => ({
  used: say`Why ${its} in ${month}?`,
  'came-back': say`Why did ${its} come back in ${month}?`,
  'three-months': say`Why ${its} for the third month in a row in ${month}?`,
})

/** What somebody asked at a fact, in words: docs/specs/004-interface-design/parts.md, "A why". */
export const Why = {
  /** As in `Why 188 errors?`, with what the fact said when somebody asked. */
  asks: ({ fact: at, value }: WhyNow, who: News['users'], clock: Clock): Wording => {
    const its = fact(at.name, Fact.says(at, value, who))
    return 'problem' in at
      ? ofProblem(its, value)[at.name]
      : ofMonth(its, Months.name(at.month, clock.now))[at.name]
  },

  /** Since when it is asked, and what the fact said then unless it says the same now. */
  asked: (
    { fact: at, value: before, asked }: WhyNow,
    { value, isCounted, users }: Pick<FactNow, 'value' | 'isCounted' | 'users'>,
    clock: Clock,
  ): Wording => {
    const when = say`Asked ${clock.ago(asked)}`
    if (!isCounted) return say`${when}. This is no longer counted.`

    const [then, now] = [Fact.says(at, before, users), Fact.says(at, value, users)]
    return then === now ? say`${when}.` : say`${when}, when it said ${then}.`
  },

  /** What an agent makes of it. An answer says that for itself. */
  stands: ({ task }: WhyNow, clock: Clock): Wording | null => {
    if (task.state !== 'waiting')
      return task.state === 'in hand' ? Handover.inHand(task, clock) : null
    return task.givenBack
      ? say`An agent gave it back, so it waits for the next one.`
      : Handover.inHand(task, clock)
  },
} as const
