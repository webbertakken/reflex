import type { InRoundKept, SpellKept, StandingKept } from '@reflex/ledger'
import { OverBudget } from '@reflex/measuring'
import type { Clock } from './clock.ts'
import { Commits } from './commits.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { say, type Wording } from './wording.ts'

const toProve = (
  spells: readonly SpellKept[],
): { readonly needed: number; readonly within: number } => ({
  needed: Math.max(
    ...spells.map(({ over, of, within }) => Number(OverBudget.needed({ over, of: of - within }))),
  ),
  within: Math.min(...spells.map((spell) => spell.within)),
})

/** What rounds tell about a measurement, or about some that are one problem, in sentences. */
export const MeasuredKnown = {
  /** Whether the machine explains it, or null when nobody knows how fast one was. */
  machine: (
    { machine }: Pick<StandingKept, 'machine'>,
    lately: readonly InRoundKept[],
  ): Wording | null => {
    if (machine !== null) {
      const { slower, faster } = machine
      const [slow, fast] = [slower, faster].map(({ over, of }) => `${over} of ${of}`)
      return say`It goes with the machine: over in ${String(slow)} rounds on the slower machines and in ${String(fast)} on the faster ones.`
    }
    const isKnown = lately.some(({ speed }) => speed !== null)
    return isKnown ? say`The machine does not explain it.` : null
  },

  swing: ({ swing }: Pick<StandingKept, 'swing'>): Wording | null => {
    if (swing === null) return null
    const times = Number(swing.toPrecision(2))
    return times === 1
      ? say`It hardly swings from one round to the next.`
      : say`From one round to the next it swings ${String(times)} times, while nothing changes.`
  },

  /** How many rounds in a row prove that all of these ended, and how many of those came. */
  toProve,

  proof: (spells: readonly SpellKept[]): Wording => {
    const { needed, within } = toProve(spells)
    const came = within === 0 ? '' : ` ${capital(Count.inWords(within))} came so far.`
    const them = spells.length === 1 ? 'within its budget' : 'with all of them within their budget'
    return say`${Count.of(needed, 'round')} in a row ${them} prove it mended.${came}`
  },

  /** In how many rounds it was over since it began, and what will prove that it ended. */
  over: (spell: SpellKept, clock: Clock): readonly Wording[] => {
    const { began, over, of, ended } = spell
    const since = say`It was over in ${Count.inDigits(over)} of ${Count.of(of, 'round')} since ${clock.moment(began.at)}.`
    return ended === null
      ? [since, Commits.within(spell), MeasuredKnown.proof([spell])]
      : [say`${since} That ended with the round of ${clock.moment(ended.at)}.`]
  },
} as const
