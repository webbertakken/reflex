import {
  type FactNow,
  type FactOfProblem,
  type FactOfUse,
  type News,
  type WhyInNews,
  type WhyNow,
  type WhyOfCounted,
} from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Fact } from './fact.ts'
import { Handover } from './handover.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { Times } from './times.ts'
import { say, type Part, type Wording } from './wording.ts'

const ofProblem = (its: Part, value: number): Readonly<Record<FactOfProblem['name'], Wording>> => ({
  errors: say`Why ${its}?`,
  versions: say`Why from ${its}?`,
  rate: say`Why ${its}?`,
  runs: say`Why no error in ${its}?`,
  expected: say`Why ${Math.round(value) === 1 ? 'was' : 'were'} ${its} expected?`,
  'after-repair': say`Why ${its} after the repair?`,
})

const ofUse = (its: Part, within: string): Readonly<Record<FactOfUse['name'], Wording>> => ({
  used: say`Why ${its} ${within}?`,
  new: say`Why ${its} for the first time ${within}?`,
  'came-back': say`Why did ${its} come back ${within}?`,
  'three-months': say`Why ${its} for the third month in a row ${within}?`,
  folders: say`Why ${its} ${within}?`,
})

/** What somebody asked at a fact, in words: docs/specs/004-interface-design/parts.md, "A why". */
export const Why = {
  /** As in `Why 188 errors?`, with what the fact said when somebody asked. */
  asks: (why: WhyNow & Pick<WhyInNews, 'about'>, who: News['users'], clock: Clock): Wording => {
    if (why.measured !== null) return MeasuredAsk.says(why.measured)

    const { fact: at, value } = why
    const its = Fact.part(at, Fact.says(at, value, who))
    if ('fault' in at) return say`Why ${its}?`
    if ('problem' in at) return ofProblem(its, value)[at.name]

    const within = Times.within(at, clock.now)
    if ('event' in at) {
      const what = why.about ? Handover.about(why.about) : say`"${at.event.join(' ')}"`
      return say`${what}, ${its} ${within}. Why?`
    }
    return ofUse(its, at.way === undefined ? within : `by ${at.way} ${within}`)[at.name]
  },

  /** What it is about, where that is more than a number of the whole project. */
  about: (why: WhyInNews, clock: Clock): Wording | null => {
    if (why.measured !== null) return MeasuredAsk.about(why.measured, clock)
    // What happened is in the question itself.
    return why.about && !('named' in why.about) ? Handover.about(why.about) : null
  },

  /** Since when it is asked, and what the fact says now unless it said the same then. */
  asked: (
    { fact: at, value: before, asked }: WhyOfCounted,
    { value, isCounted, users }: Pick<FactNow, 'value' | 'isCounted' | 'users'>,
    clock: Clock,
  ): Wording => {
    const when = say`Asked ${clock.ago(asked)}`
    if (!isCounted) return say`${when}. This is no longer counted.`

    const [then, now] = [Fact.says(at, before, users), Fact.says(at, value, users)]
    return then === now ? say`${when}.` : say`${when}. Now it says ${now}.`
  },

  /** What an agent makes of it. An answer says that for itself. */
  stands: ({ task }: WhyNow, clock: Clock): Wording | null => {
    if (task.state === 'answered') return null
    return task.state === 'repaired'
      ? say`An agent said that ${{ is: 'version', text: task.version }} does it.`
      : Handover.inHand(task, clock)
  },
} as const
