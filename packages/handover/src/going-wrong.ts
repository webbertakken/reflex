import type { FaultShown } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { FaultStanding } from './fault-standing.ts'
import { capital } from './handover.ts'
import { say, type Part, type Wording } from './wording.ts'

/** Whether anything goes wrong now, in two sentences before every fault by itself. */
export type GoingWrong = { readonly says: Wording; readonly below: string }

/** What came so lately comes now, for whoever looks. */
const NOW = 10 * 60_000

type Asked = {
  readonly faults: readonly (FaultShown & { readonly project: string })[]
  readonly whose: string
  /** As in `the last 24 hours`. */
  readonly time: string
  /** Whether it is about some of them alone, or about a time that is over. */
  readonly isNarrowed: boolean
}

const worse = (text: string): Part => ({ is: 'verdict', text, verdict: 'worse' })

const said = (fault: Asked['faults'][number]): string =>
  `"${(FaultStanding.problem(fault, fault.project)?.says ?? fault.words).replace(/\.$/, '')}"`

const newIn = (faults: Asked['faults']): string => {
  const many = faults.filter(({ state }) => state === 'new').length
  if (many === 0) return ''
  if (faults.length === 1) return ' It is new.'
  return many === faults.length
    ? ' All of them are new.'
    : ` ${capital(Count.inWords(many))} of them ${many === 1 ? 'is' : 'are'} new.`
}

/** docs/specs/004-interface-design/pages.md, "The page of errors". */
export const GoingWrong = {
  of: ({ faults, whose, time, isNarrowed }: Asked, clock: Clock): GoingWrong => {
    if (isNarrowed) {
      return {
        says:
          faults.length === 0
            ? say`No fault is like that.`
            : say`${capital(Count.ofInWords(faults.length, 'fault'))} ${faults.length === 1 ? 'is' : 'are'} like that.`,
        below: `In ${whose}, in ${time}.`,
      }
    }

    const open = faults.filter(({ state }) => state !== 'ignored' && state !== 'resolved')
    const errors = open.filter(({ level }) => level === 'error')
    const [last] = errors.toSorted((one, other) => other.last - one.last)
    const warnings = open.length - errors.length
    const besides =
      warnings === 0 ? '' : ` ${capital(Count.ofInWords(warnings, 'warning'))} came besides.`
    if (last === undefined) {
      return {
        says: say`Nothing went wrong in ${time}.`,
        below:
          warnings === 0
            ? `No error and no warning came in ${whose}.`
            : `No error came in ${whose}.${besides}`,
      }
    }

    const times = `${said(last)} came ${Count.times(last.times)}, ${last.times === 1 ? '' : 'the last time '}${clock.ago(last.last)}.`
    const all =
      errors.length === 1
        ? ''
        : ` ${capital(Count.ofInWords(errors.length, 'error'))} that differ came in ${time}.`
    return {
      says:
        clock.now - last.last <= NOW
          ? say`Something ${worse('goes wrong now')}.`
          : say`Nothing goes wrong now.`,
      below: `${times}${all}${newIn(errors)}${besides}`,
    }
  },
} as const
