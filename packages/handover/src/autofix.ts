import type { AutofixNow, News } from '@reflex/ledger'
import { capital } from './capital.ts'
import { Count } from './count.ts'
import { listed } from './handover.ts'
import { say, Wording } from './wording.ts'

/** Whether each problem of a project goes to an agent by itself. */
export type AutofixTold = {
  readonly isOn: boolean
  readonly says: Wording
}

/** What a project answered, by its name. */
type Told = { readonly project: string; readonly news: News }

const areOpen = (open: number): string =>
  open === 1 ? 'one that is open' : `${Count.inWords(open)} that are open`

/** What becomes of those that are open already, once it is on. */
const atOnce = ({ open, most }: AutofixNow): string => {
  if (open === 0) return ''
  return open > most
    ? ` The ${areOpen(open)} go as well, at most ${most} in 24 hours.`
    : ` The ${areOpen(open)} ${open === 1 ? 'goes' : 'go'} at once.`
}

/** Which wait although it is on, for as many went as may. */
const stillWait = ({ open, most, isFull }: AutofixNow): string =>
  isFull && open > 0
    ? ` ${most} went in 24 hours, so ${Count.inWords(open)} ${open === 1 ? 'waits' : 'wait'} until there is room.`
    : ''

const EACH = 'goes to an agent by itself, once, however many errors it has.'

const linked = (those: readonly Told[]): Wording => {
  const names = those.map(
    ({ project }) => say`${{ is: 'project', text: project, part: 'Autofix' }}`,
  )
  const [first, second] = names
  return names.length === 2 && first && second ? say`${first} and ${second}` : listed(names)
}

/** docs/specs/004-interface-design/parts.md, "Autofix". */
export const Autofix = {
  /** On the page of its project. */
  of: (now: AutofixNow): AutofixTold =>
    now.since === null
      ? {
          isOn: false,
          says: say`Each problem waits for you. With autofix it ${EACH}${atOnce(now)}`,
        }
      : {
          isOn: true,
          says: say`Each problem ${EACH}${stillWait(now)}`,
        },

  /** Where it is on and where it can be turned on, in one line, or null where no project told anything yet. */
  together: (told: readonly Told[]): Wording | null => {
    const those = told.filter(({ news }) => news.lastMessage !== null)
    const [on, off] = [
      those.filter(({ news }) => news.isAutofixed),
      those.filter(({ news }) => !news.isAutofixed),
    ]
    if (those.length === 0) return null
    if (on.length === 0) {
      return say`Autofix is off, so each problem waits for you. Turn it on at ${linked(off)}.`
    }
    if (off.length > 0) {
      return say`Autofix is on at ${linked(on)}. You can turn it on at ${linked(off)} as well.`
    }
    return on.length === 1
      ? say`Autofix is on at ${linked(on)}.`
      : say`Autofix is on at all ${Count.ofInWords(on.length, 'project')}.`
  },

  /** As an agent reads it. */
  text: ({ isOn, says }: AutofixTold): string =>
    `autofix: ${isOn ? 'on' : 'off'}. ${capital(Wording.text(says))}`,
} as const
