import type { FaultShown } from '@reflex/ledger'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { FaultStanding } from './fault-standing.ts'
import { capital } from './handover.ts'
import { saidShort } from './said-short.ts'
import { say, type Part, type Wording } from './wording.ts'

/** Whether anything fails now, in two sentences before every fault by itself. */
export type GoingWrong = { readonly says: Wording; readonly below: string }

/** What came so lately comes now, for whoever looks. */
const NOW = 10 * 60_000

type FaultAt = FaultShown & { readonly project: string }

type Asked = {
  readonly faults: readonly FaultAt[]
  /** How many there are of each besides those. */
  readonly besides: { readonly errors: number; readonly warnings: number }
  readonly whose: string
  /** As in `the last 24 hours`. */
  readonly time: string
  /** Whether it is about some of them alone, or about a time that is over. */
  readonly isNarrowed: boolean
}

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const said = (fault: FaultAt): string =>
  `"${saidShort(FaultStanding.problem(fault, fault.project)?.says ?? FaultStanding.inText(FaultStanding.said(fault)))}"`

const isAllNew = (faults: readonly FaultAt[]): boolean =>
  faults.length > 1 && faults.every(({ state }) => state === 'new')

const ALL_NEW = 'All of them are new.'

const newIn = (faults: readonly FaultAt[], errors: readonly FaultAt[]): string => {
  if (isAllNew(faults)) return ALL_NEW
  const many = errors.filter(({ state }) => state === 'new').length
  if (many === 0) return ''
  if (errors.length === 1) return 'That error is new.'
  return `${capital(Count.inWords(many))} of the errors ${many === 1 ? 'is' : 'are'} new.`
}

const lastOf = (faults: readonly FaultAt[]): number => Math.max(...faults.map(({ last }) => last))

/** As in `"no room" came 40 times, the last time 3 minutes ago.` */
const cameOf = (told: FaultAt, clock: Clock): string => {
  const { times, all, first, last } = told
  const came = `${said(told)} came ${Count.times(times)}`
  if (times === 1) return `${came}, ${clock.ago(last)}.`
  return times === all && clock.ago(first) === clock.ago(last)
    ? `${came} within ${Clock.span(last - first)}, ${clock.ago(last)}.`
    : `${came}, the last time ${clock.ago(last)}.`
}

/** What fails now is quoted. Of what is over the list has the words, and the sentence when it ended. */
const errorsIn = (
  errors: readonly FaultAt[],
  { isNow, many, time }: { isNow: boolean; many: number; time: string },
  clock: Clock,
): string => {
  const [told] = errors.toSorted((one, other) => other.last - one.last)
  if (told === undefined) return ''
  if (many === 1) return cameOf(told, clock)
  return isNow
    ? `${cameOf(told, clock)} ${capital(Count.ofInWords(many, 'different error'))} came in ${time}.`
    : `The last error came ${clock.ago(told.last)}, one of ${Count.inWords(many)} different ones in ${time}.`
}

/** As in `refused 503 slots-full`, which its writer did on purpose: that is no fault of it. */
const isRefusal = ({ words }: FaultAt): boolean => /^(?:\[[^\]]*\]\s*)*refused\b/i.test(words)

/** As in `1,802 requests were refused, the last one 17 seconds ago.` */
const linesIn = (
  faults: readonly FaultAt[],
  { one, what, least }: { one: string; what: readonly [one: string, many: string]; least: string },
  clock: Clock,
): string => {
  const lines = faults.reduce((sum, { times }) => sum + times, 0)
  if (lines === 0) return ''
  const last = clock.ago(lastOf(faults))
  return lines === 1
    ? `${least}1 ${one} ${what[0]}, ${last}.`
    : `${least}${Count.of(lines, one)} ${what[1]}, the last one ${last}.`
}

const warningsIn = (
  warnings: readonly FaultAt[],
  besides: number,
  clock: Clock,
): readonly string[] => {
  const least = besides === 0 ? '' : 'At least '
  const refusals = warnings.filter(isRefusal)
  const others = warnings.filter((one) => !isRefusal(one))
  return [
    linesIn(refusals, { one: 'request', what: ['was refused', 'were refused'], least }, clock),
    linesIn(
      others,
      { one: refusals.length === 0 ? 'warning' : 'other warning', what: ['came', 'came'], least },
      clock,
    ),
  ]
}

/** docs/specs/004-interface-design/pages.md, "The page of errors". */
export const GoingWrong = {
  isAllNew,

  of: ({ faults, besides, whose, time, isNarrowed }: Asked, clock: Clock): GoingWrong => {
    if (isNarrowed) {
      const many = faults.length + besides.errors + besides.warnings
      return {
        says:
          faults.length === 0
            ? say`No fault is like that.`
            : say`${capital(Count.ofInWords(many, 'fault'))} ${many === 1 ? 'is' : 'are'} like that.`,
        below: `In ${whose}, in ${time}.${isAllNew(faults) ? ` ${ALL_NEW}` : ''}`,
      }
    }

    const open = faults.filter(({ state }) => state !== 'ignored' && state !== 'resolved')
    const errors = open.filter(({ level }) => level === 'error')
    const warnings = warningsIn(
      open.filter(({ level }) => level !== 'error'),
      besides.warnings,
      clock,
    )
    const isNow = errors.some(({ last }) => clock.now - last <= NOW)
    const many = errors.length + besides.errors
    const its = [errorsIn(errors, { isNow, many, time }, clock), newIn(open, errors)]
    const below = (isNow ? [...its, ...warnings] : [...warnings, ...its]).filter(Boolean).join(' ')
    if (errors.length === 0) {
      return {
        says: say`Nothing failed in ${time}.`,
        below: below || `No error and no warning came in ${whose}.`,
      }
    }
    return {
      says: isNow ? say`Something ${worse('fails now')}.` : say`Nothing fails now.`,
      below,
    }
  },
} as const
