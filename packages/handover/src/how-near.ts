import type { Budget, State } from '@reflex/measuring'
import { MeasurementTold } from './measurement-told.ts'

type Words = Readonly<Record<State, string>>

const OF_TIME: Words = {
  over: 'slow',
  'too close': 'slow now and then',
  'over once': 'slow the last time',
  worse: 'slower than before',
  back: 'fast again',
  within: 'fast enough',
  kept: 'without a budget',
}

const overBy = (over: string): Words => ({
  over,
  'too close': `${over} now and then`,
  'over once': `${over} the last time`,
  worse: 'worse than before',
  back: 'within budget again',
  within: 'within budget',
  kept: 'without a budget',
})

const [AT_MOST, AT_LEAST] = [overBy('over budget'), overBy('short of budget')]

type Judged = {
  readonly unit: string | null
  readonly standing: { readonly budget: Budget | null }
}

/** How something that is measured stands beside its budget, as somebody says who uses it. */
export const HowNear = {
  /** Of several it is about time only where each of them is. */
  says: (state: State, those: readonly Judged[]): string => {
    if (those.every(({ standing }) => standing.budget !== null && 'atLeast' in standing.budget))
      return AT_LEAST[state]
    return (those.every(({ unit }) => MeasurementTold.isTime(unit)) ? OF_TIME : AT_MOST)[state]
  },
} as const
