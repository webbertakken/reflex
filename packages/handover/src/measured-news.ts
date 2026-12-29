import type { MeasurementListed } from '@reflex/ledger'
import { Budget, Measured, Standing, type Move } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { MeasurementTold } from './measurement-told.ts'
import { say, type Wording } from './wording.ts'

/** What there is to say of a measurement that needs nobody. */
export type MeasuredNews = {
  readonly mark: 'over' | 'too close' | 'over once' | 'worse' | 'moved' | 'better' | 'back'
  readonly says: Wording
  readonly below: Wording
  /** The one that it tells of, which is that nearest to its budget where there are several. */
  readonly of: MeasurementListed
}

const DAY = 86_400_000

/** What moved the same way within so long is one thing. */
const TOGETHER = 8 * DAY

type MovedMark = Extract<MeasuredNews['mark'], 'worse' | 'moved' | 'better'>
type Moved = { readonly one: MeasurementListed; readonly move: Move; readonly mark: MovedMark }

/** As in `84 ms, was under 50 ms, of 100 ms`. */
const wasAndIs = (
  { is, was }: { readonly is: Measured; readonly was: Measured },
  budget: Budget | null,
  unit: string | null,
): string => {
  const allowed = budget === null ? [] : [`of ${Amount.allowed(budget, unit)}`]
  return [Amount.of(is, unit), `was ${Amount.of(was, unit)}`, ...allowed].join(', ')
}

const movedIn = (one: MeasurementListed, now: number): readonly Moved[] => {
  const move = Standing.movedLately(one.standing, now)
  const isTold = one.state === 'worse' || one.state === 'within' || one.state === 'kept'
  if (move === null || !isTold) return []
  return [{ one, move, mark: move.isWorse === null ? 'moved' : move.isWorse ? 'worse' : 'better' }]
}

/** Those of one group that moved the same way at about the same time, in the order in which they did. */
const together = (all: readonly Moved[]): readonly (readonly [Moved, ...Moved[]])[] => {
  const alike = Map.groupBy(all, ({ one, mark }) => JSON.stringify([one.group, mark]))
  return [...alike.values()].flatMap((those) =>
    those
      .toSorted((one, other) => one.move.at - other.move.at)
      .reduce<readonly (readonly [Moved, ...Moved[]])[]>((clusters, moved) => {
        const last = clusters.at(-1)
        return last !== undefined && moved.move.at - last[0].move.at <= TOGETHER
          ? [...clusters.slice(0, -1), [...last, moved]]
          : [...clusters, [moved]]
      }, []),
  )
}

/** How near it came to its budget, or beyond it from 1 on. */
const nearness = ({ one, move }: Moved): number => {
  const { budget } = one.standing
  if (budget === null) return 0
  const [bound, allowed] = [Measured.bound(move.is), Budget.allowed(budget)]
  return 'atMost' in budget ? bound / allowed : allowed / bound
}

const newsOfMoves = (those: readonly [Moved, ...Moved[]], clock: Clock): MeasuredNews => {
  const { one, move, mark } = those.reduce((nearest, other) =>
    nearness(other) > nearness(nearest) ? other : nearest,
  )
  const since = clock.moment(those[0].move.at)
  const values = wasAndIs(move, one.standing.budget, one.unit)
  const isAlone = those.length === 1
  const who = isAlone ? MeasurementTold.nameOf(one) : one.group
  const many = capital(Count.ofInWords(those.length, 'measurement'))
  return {
    mark,
    says: say`${who} ${MeasurementTold.went(move, one.unit)}.`,
    below: isAlone
      ? say`${values}, since ${since}.`
      : say`${one.name}: ${values}. ${many} did so since ${since}.`,
    of: one,
  }
}

type Said = Omit<MeasuredNews, 'of'>

/** How a budget stands, where a word on that is due. */
const saidOfBudget = (one: MeasurementListed, clock: Clock): Said | null => {
  const { state, unit, lately, latest, standing } = one
  const { budget, over, of, wouldHold, spell, timesBudget } = standing
  if (budget === null) return null

  const name = MeasurementTold.nameOf(one)
  const is = Amount.beside(latest.measured, budget, unit)
  if (state === 'over' && spell !== null) {
    return {
      mark: 'over',
      says: say`${name} is over its budget.`,
      below: say`${is}, since ${clock.moment(spell.began.at)}.`,
    }
  }
  if (state === 'over once') {
    return {
      mark: 'over once',
      says: say`${name} was over its budget in the last round.`,
      below: say`${is}. One round may be chance: the next one tells.`,
    }
  }
  if (state === 'too close' && wouldHold !== null) {
    const often = `${Count.inDigits(over)} of the last ${Count.of(of, 'round')}`
    return {
      mark: 'too close',
      says: say`${name} is too close to its budget to tell.`,
      below: say`It was over its budget of ${Amount.allowed(budget, unit)} in ${often}. ${capital(Amount.allowed(wouldHold, unit))} would hold 19 of 20 rounds.`,
    }
  }
  if (state === 'back' && spell !== null && spell.ended !== null) {
    const { ended, within } = spell
    const nth = lately.findIndex(({ round }) => round === ended.round)
    const since = lately.slice(Math.max(0, nth + 1 - within)).map(({ measured }) => measured)
    const was = { is: Number(timesBudget) * Budget.allowed(budget) }
    return {
      mark: 'back',
      says: say`${name} is within its budget again.`,
      below: say`${wasAndIs({ is: Measured.middle(since), was }, budget, unit)}. Proven ${clock.moment(ended.at)}.`,
    }
  }
  return null
}

const ORDER = ['over', 'too close', 'over once', 'worse', 'moved', 'better', 'back'] as const

/** What is worth a word of all that is measured, the most urgent first: docs/specs/015-measurements/measurements.md. */
export const MeasuredNews = {
  of: (measurements: readonly MeasurementListed[], clock: Clock): readonly MeasuredNews[] => {
    const news = [
      ...measurements.flatMap((one) => {
        const said = saidOfBudget(one, clock)
        return said === null ? [] : [{ ...said, of: one }]
      }),
      ...together(measurements.flatMap((one) => movedIn(one, clock.now))).map((those) =>
        newsOfMoves(those, clock),
      ),
    ]
    return news.toSorted((one, other) => ORDER.indexOf(one.mark) - ORDER.indexOf(other.mark))
  },
} as const
