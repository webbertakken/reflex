import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { Changed, Verdict } from './happenings.ts'
import type { TimingTold } from './timings.ts'
import { say, type Part, type Wording } from './wording.ts'

const things = (count: number): string => capital(Count.ofInWords(count, 'thing'))

const WORSE: Part = { is: 'verdict', text: 'worse', verdict: 'worse' }
const BETTER: Part = { is: 'verdict', text: 'better', verdict: 'better' }

/** Which things take longer than before and which less long, and which numbers went up or down. */
export const howTheyTurned = (timings: readonly TimingTold[]): string =>
  (
    [
      ['worse', true, 'got slower'],
      ['better', true, 'got faster'],
      ['worse', false, 'went up'],
      ['better', false, 'went down'],
    ] as const
  )
    .map(([verdict, isTime, word]) => {
      const [first, ...others] = timings.filter(
        (one) => one.verdict === verdict && one.isTime === isTime,
      )
      if (first === undefined) return ''
      return others.length === 0
        ? ` ${capital(first.name)} ${word}.`
        : ` ${capital(Count.ofInWords(others.length + 1, 'timing'))} ${word}.`
    })
    .join('')

/** How many got worse and how many better, and behind that how many are neither. */
export const howItWent = (
  changed: readonly Pick<Changed, 'verdict'>[],
): { readonly says: Wording; readonly more: string } => {
  const many = (verdict: Verdict) => changed.filter((one) => one.verdict === verdict).length
  const [worse, better, neither] = [many('worse'), many('better'), many('neither')]
  if (changed.length === 0) return { says: say`Nothing changed more than usual.`, more: '' }
  if (worse + better === 0)
    return { says: say`${things(neither)} changed more than usual.`, more: '' }

  const more =
    neither === 0
      ? ''
      : ` ${capital(Count.ofInWords(neither, 'other'))} changed, neither good nor bad.`
  if (worse === 0)
    return { says: say`${things(better)} got ${BETTER}, and nothing got worse.`, more }
  if (better === 0)
    return { says: say`${things(worse)} got ${WORSE}, and nothing got better.`, more }
  return {
    says: say`${things(worse)} got ${WORSE}, and ${Count.inWords(better)} got ${BETTER}.`,
    more,
  }
}
