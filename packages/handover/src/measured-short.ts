import type { MeasuredBriefly } from '@reflex/ledger'
import { capital } from './capital.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { HowNear } from './how-near.ts'
import { LoudFirst } from './loud-first.ts'
import { MeasuredAge } from './measured-age.ts'
import { say, type Part, type Wording } from './wording.ts'

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

/** What is measured, in one sentence for every page: docs/specs/015-measurements/measurements.md, "What leads there". */
export const MeasuredShort = {
  /** Whether something is over its budget by rounds that are young enough to tell of today. */
  isOver: ({ each, rounds }: MeasuredBriefly, now: number): boolean =>
    !MeasuredAge.isOld(rounds, now) && each.some(({ state }) => state === 'over'),

  /** As in `Dragging a shape is slow.` */
  headline: ({ each, rounds }: MeasuredBriefly, clock: Clock): Wording => {
    if (MeasuredAge.isOld(rounds, clock.now)) {
      const ago = clock.ago(rounds.last.at).replace(/ ago$/, '')
      return say`Nobody has measured ${worse(`for ${ago}`)}.`
    }
    const [first] = LoudFirst.of(each)
    if (first !== undefined && LoudFirst.is(first)) {
      return say`${first.group} is ${worse(HowNear.says(first.state, [first]))}.`
    }
    return each.every(({ standing }) => standing.budget === null)
      ? say`Nothing here has a budget yet.`
      : say`Everything is ${HowNear.says('within', each)}.`
  },

  /** The same with how many more are over their budgets, for a page that does not list them. */
  says: (measured: MeasuredBriefly, clock: Clock): Wording => {
    const headline = MeasuredShort.headline(measured, clock)
    const over = measured.each.filter(({ state }) => state === 'over').map(({ group }) => group)
    const more = new Set(over).size - 1
    if (more < 1 || !MeasuredShort.isOver(measured, clock.now)) return headline
    const them = more === 1 ? 'more is over its budget' : 'more are over their budgets'
    return say`${headline} ${capital(Count.inWords(more))} ${them}.`
  },
} as const
