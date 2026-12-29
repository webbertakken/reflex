import type { MeasuredCounts } from '@reflex/ledger'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { say, type Part, type Wording } from './wording.ts'

/** What a project measured since somebody looked. */
type Came = {
  readonly project: string
  readonly measured: MeasuredCounts & { readonly came: number }
}

/** So many projects are named, and more of them are counted. */
const MOST_NAMED = 2

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const isOrAre = (count: number): string => (count === 1 ? 'is' : 'are')

const named = (project: string): Part => ({ is: 'measured', text: project })

const from = ([first, ...others]: readonly Came[]): Wording => {
  const [second] = others
  if (first === undefined || others.length >= MOST_NAMED) {
    return say`${Count.of(others.length + 1, 'project')}`
  }
  const its = named(first.project)
  return second === undefined ? say`${its}` : say`${its} and ${named(second.project)}`
}

/** What is measured, in a sentence: docs/specs/015-measurements/measurements.md, "What leads there". */
export const MeasuredShort = {
  /** As in `Five of 38 are over budget, and four got worse within it.`, or with a noun after the number. */
  says: ({ all, budgets, over, worse: got, isWorseWithin }: MeasuredCounts, noun = ''): Wording => {
    const more =
      got === 0
        ? say``
        : say`, and ${Count.inWords(got)} got worse${isWorseWithin ? ' within it' : ''}`
    if (budgets === 0) {
      return say`${capital(Count.ofInWords(all, 'measurement'))} without a budget${more}.`
    }
    const them = `${Count.inWords(budgets)}${noun === '' ? '' : ` ${noun}s`}`
    if (over === 0) return say`None of ${them} is over budget${more}.`
    return say`${capital(Count.inWords(over))} of ${them} ${worse(`${isOrAre(over)} over budget`)}${more}.`
  },

  /** As in `5 of 38 over` and `24 within`. */
  count: ({ all, budgets, over }: MeasuredCounts): string => {
    if (budgets === 0) return `${Count.inDigits(all)} without a budget`
    return over === 0
      ? `${Count.inDigits(budgets)} within`
      : `${Count.inDigits(over)} of ${Count.inDigits(budgets)} over`
  },

  /** What came of all projects since somebody looked, or null when nothing did. */
  came: (all: readonly Came[]): Wording | null => {
    const those = all.filter(({ measured }) => measured.came > 0)
    if (those.length === 0) return null

    const sum = (count: (measured: Came['measured']) => number): number =>
      those.reduce((total, { measured }) => total + count(measured), 0)
    const [came, over] = [sum((one) => one.came), sum((one) => one.over)]
    const stands =
      sum(({ budgets }) => budgets) === 0
        ? say``
        : say`, and ${over === 0 ? 'none' : Count.inWords(over)} ${isOrAre(Math.max(1, over))} over budget`
    return say`${Count.of(came, 'measurement')} came from ${from(those)}${stands}.`
  },
} as const
