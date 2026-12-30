import type { FaultShown } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { FaultStanding } from './fault-standing.ts'
import { capital } from './handover.ts'
import { saidShort } from './said-short.ts'
import { say, type Part, type Wording } from './wording.ts'

/** Whether anything goes wrong now, in two sentences before every fault by itself. */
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
  `"${saidShort(FaultStanding.problem(fault, fault.project)?.says ?? fault.words)}"`

const isAllNew = (faults: readonly FaultAt[]): boolean =>
  faults.length > 1 && faults.every(({ state }) => state === 'new')

const newIn = (faults: readonly FaultAt[], errors: readonly FaultAt[]): string => {
  if (isAllNew(faults)) return ' All of them are new.'
  const many = errors.filter(({ state }) => state === 'new').length
  if (many === 0) return ''
  if (errors.length === 1) return ' That error is new.'
  return ` ${capital(Count.inWords(many))} of the errors ${many === 1 ? 'is' : 'are'} new.`
}

/** What goes wrong now is the last that came, and of what is over the one that came most says most. */
const toldOf = (errors: readonly FaultAt[], isNow: boolean): FaultAt | undefined =>
  errors.toSorted((one, other) => (isNow ? 0 : other.times - one.times) || other.last - one.last)[0]

/** As in `"no room" came most: 40 times, the last time 3 hours ago.` */
const cameOf = (
  told: FaultAt,
  { isNow, ofMany }: { isNow: boolean; ofMany: boolean },
  clock: Clock,
): string => {
  const times = Count.times(told.times)
  const last = clock.ago(told.last)
  if (told.times === 1) return `${said(told)} came once, ${last}.`
  return `${said(told)} came ${ofMany && !isNow ? 'most: ' : ''}${times}, the last time ${last}.`
}

/** As in `Three errors that differ came in the last 24 hours, and two warnings.` */
const manyIn = (errors: number, warnings: number, time: string): string => {
  const besides = Count.ofInWords(warnings, 'warning')
  if (errors === 1) return warnings === 0 ? '' : ` ${capital(besides)} came besides.`
  const all = ` ${capital(Count.ofInWords(errors, 'error'))} that differ came in ${time}`
  return warnings === 0 ? `${all}.` : `${all}, and ${besides}.`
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
        below: `In ${whose}, in ${time}.${isAllNew(faults) ? ' All of them are new.' : ''}`,
      }
    }

    const open = faults.filter(({ state }) => state !== 'ignored' && state !== 'resolved')
    const errors = open.filter(({ level }) => level === 'error')
    const warnings = open.length - errors.length + besides.warnings
    const isNow = errors.some(({ last }) => clock.now - last <= NOW)
    const told = toldOf(errors, isNow)
    if (told === undefined) {
      return {
        says: say`Nothing went wrong in ${time}.`,
        below:
          warnings === 0
            ? `No error and no warning came in ${whose}.`
            : `No error came in ${whose}. ${capital(Count.ofInWords(warnings, 'warning'))} came besides.${newIn(open, errors)}`,
      }
    }

    const many = errors.length + besides.errors
    const came = cameOf(told, { isNow, ofMany: many > 1 }, clock)
    return {
      says: isNow ? say`Something ${worse('goes wrong now')}.` : say`Nothing goes wrong now.`,
      below: `${came}${manyIn(many, warnings, time)}${newIn(open, errors)}`,
    }
  },
} as const
