import type { MeasurementListed } from '@reflex/ledger'
import { Budget, Measured, type Move } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { MeasurementTold } from './measurement-told.ts'
import { say, type Wording } from './wording.ts'

/** Something that went better, or another way of which nobody said whether it is good. Nobody has to do anything. */
export type MeasuredTurned = {
  readonly mark: 'moved' | 'better' | 'back'
  readonly name: string
  readonly path: string
  readonly says: Wording
}

const andMore = (many: number): string =>
  many === 1 ? '' : ` So did ${Count.inWords(many - 1)} more of its measurements.`

const backIn = (one: MeasurementListed, clock: Clock): Wording | null => {
  const { state, unit, lately, standing } = one
  const { budget, spell, timesBudget } = standing
  if (state !== 'back' || budget === null || spell === null || spell.ended === null) return null
  const { ended, within } = spell
  const nth = lately.findIndex(({ round }) => round === ended.round)
  const since = lately.slice(Math.max(0, nth + 1 - within)).map(({ measured }) => measured)
  const was = { is: Number(timesBudget) * Budget.allowed(budget) }
  return say`${Amount.wasAndIs({ is: Measured.middle(since), was }, budget, unit)}. Proven ${clock.moment(ended.at)}.`
}

const markOf = ({ isWorse }: Move): 'moved' | 'better' => (isWorse === null ? 'moved' : 'better')

/** What went back within its budget, or moved without getting worse, one for each group. */
export const MeasuredTurned = {
  of: (measurements: readonly MeasurementListed[], clock: Clock): readonly MeasuredTurned[] => {
    const all = measurements.flatMap(
      (one): readonly (MeasuredTurned & { readonly group: string })[] => {
        const { group, path, standing, unit } = one
        const move = MeasurementTold.movedLately(one, clock.now)
        const its = { group, path, name: MeasurementTold.nameOf(one) }
        const back = backIn(one, clock)
        if (back !== null) return [{ ...its, mark: 'back', says: back }]
        if (move === null || move.isWorse === true) return []
        const says = say`${Amount.wasAndIs(move, standing.budget, unit)}, since ${clock.moment(move.at)}.`
        return [{ ...its, mark: markOf(move), says }]
      },
    )
    const alike = Map.groupBy(all, ({ group, mark }) => JSON.stringify([group, mark]))
    return [...alike.values()].flatMap((those) =>
      those.slice(0, 1).map(({ mark, name, path, says }) => ({
        mark,
        name,
        path,
        says: say`${says}${andMore(those.length)}`,
      })),
    )
  },
} as const
