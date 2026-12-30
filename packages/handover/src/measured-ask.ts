import type { MeasuredWhen, MeasurementNow } from '@reflex/ledger'
import { Measured, Standing, type Budget, type Move } from '@reflex/measuring'
import { Amount } from './amount.ts'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Handover } from './handover.ts'
import { HowNear } from './how-near.ts'
import { InHand, type Said } from './in-hand.ts'
import { MeasurementTold } from './measurement-told.ts'
import { say, type Wording } from './wording.ts'

/** What can be decided about a measurement, or what came of that. */
export type MeasuredAsk = {
  readonly state: 'needs a person' | 'waiting' | 'in hand' | 'said' | 'set aside' | 'can be asked'
  /** Whether it is among what needs a person now: `Pressing`. A budget that is too close to tell can wait. */
  readonly presses: boolean
  readonly stands?: Wording
  readonly said?: Said
  readonly choices: readonly Choice[]
}

type OfBudget = Exclude<MeasuredWhen, { readonly wants: 'why' }>

/** What was repaired is told for so long. */
const TOLD_FOR = 14 * 86_400_000

const isMore = ({ was, is }: Move): boolean => Measured.inOrder(is, was) > 0

/** As in `it takes longer`, or `it went up` for what is no time. */
const moved = (move: Move, unit: string | null): string => `it ${MeasurementTold.went(move, unit)}`

const better = ({ budget, unit }: OfBudget): string =>
  MeasurementTold.isFaster(budget, unit)
    ? 'make it faster'
    : `bring it further within its budget of ${Amount.allowed(budget, unit)}`

/** What an agent is to do, as in `give it a budget of 120 ms`. */
const toDo = (when: OfBudget): string =>
  when.wants === 'budget'
    ? `give it a budget of ${Amount.allowed(when.wouldHold, when.unit)}`
    : better(when)

const whyIn = (name: string, move: Move, unit: string | null): Wording => {
  if (HowNear.isTime(unit)) {
    return say`Why does ${name} take ${isMore(move) ? 'longer' : 'less long'}?`
  }
  return say`Why did ${name} go ${isMore(move) ? 'up' : 'down'}?`
}

/** A budget that is too close to tell, with what its rounds say of another one. */
type TooClose = Pick<MeasurementNow, 'unit'> & {
  readonly standing: Pick<Standing, 'over' | 'of'> &
    Readonly<Record<'budget' | 'wouldHold', Budget>>
}

const isTooClose = (one: MeasurementNow): one is MeasurementNow & TooClose => one.asks !== null

const later = (over: number): MeasuredAsk => ({
  state: 'set aside',
  presses: false,
  stands: say`Somebody chose Later. Reflex asks again once it was over in more than ${Count.inDigits(over)} of the last 20 rounds.`,
  choices: [Choice.askAgain],
})

/** What an agent has to do or has, or null when it has nothing any more. */
const inHand = ({ asked }: MeasurementNow, clock: Clock): MeasuredAsk | null => {
  if (asked === null) return null
  const { measured, task } = asked
  if (task.state !== 'waiting' && task.state !== 'in hand') return null

  const [asking, back] = [InHand.asking(task, clock), InHand.toTakeBack(task, clock.now)]
  const said = asking?.said ?? InHand.said(task, clock)
  const what =
    measured.wants === 'why' ? `why ${moved(measured.move, measured.unit)}` : `to ${toDo(measured)}`
  return {
    state: asking === null ? task.state : 'needs a person',
    presses: asking !== null,
    stands: say`Asked ${what}, ${clock.ago(asked.asked)}. ${Handover.inHand(task, clock)}`,
    ...(said === null ? {} : { said }),
    choices: asking?.choices ?? (back === null ? [] : [back]),
  }
}

/** What came of the last that an agent had, for as long as that is worth a word. */
const cameOf = ({ asked, standing }: MeasurementNow, clock: Clock): MeasuredAsk | null => {
  if (asked === null) return null
  const { measured, task } = asked
  if (measured.wants === 'why') {
    const said = InHand.said(task, clock)
    const isOfThisMove = measured.move.at === Standing.movedLately(standing, clock.now)?.at
    return isOfThisMove && said !== null
      ? {
          state: 'said',
          presses: false,
          stands: say`Asked why ${moved(measured.move, measured.unit)}, ${clock.ago(asked.asked)}.`,
          said,
          choices: [Choice.whyAgain],
        }
      : null
  }
  if (task.state !== 'repaired' || clock.now - task.at > TOLD_FOR) return null
  const yet = standing.of === 0 ? ' No round has it yet.' : ''
  return {
    state: 'said',
    presses: false,
    stands: say`An agent was to ${toDo(measured)}, and said that ${{ is: 'version', text: task.version }} does it.${yet}`,
    choices: [],
  }
}

/** What somebody asks of an agent at a measurement: docs/specs/015-measurements/measurements.md. */
export const MeasuredAsk = {
  /** As in `Why does Opening, City map take longer?`. */
  says: (when: MeasuredWhen): Wording => {
    const name = MeasurementTold.nameOf(when)
    return when.wants === 'why' ? whyIn(name, when.move, when.unit) : say`${name}: ${toDo(when)}.`
  },

  /** What was measured when somebody asked. */
  about: (when: MeasuredWhen, clock: Clock): Wording => {
    if (when.wants === 'why') {
      const { move, budget, unit } = when
      return say`${Amount.wasAndIs(move, budget, unit)}, since ${clock.moment(move.at)}.`
    }
    return MeasurementTold.wasOver(when)
  },

  /** What can become of a budget that is too close to tell. What is better for its users stands first. */
  choices: ({ standing: { budget, wouldHold, over, of }, unit }: TooClose): readonly Choice[] => [
    MeasurementTold.isFaster(budget, unit) ? Choice.faster : Choice.further,
    {
      ...Choice.widen,
      brings: `An agent sets the budget to ${Amount.allowed(wouldHold, unit)}, which would have held 19 of the last 20 rounds. For whoever uses it nothing changes.`,
    },
    {
      ...Choice.laterHere,
      brings: `Reflex asks again once it was over its budget in more than ${Count.inDigits(over)} of the last ${Count.of(of, 'round')}.`,
    },
  ],

  /** Null for what nobody can decide anything about. */
  of: (one: MeasurementNow, clock: Clock): MeasuredAsk | null => {
    const has = inHand(one, clock)
    if (has !== null) return has
    if (isTooClose(one)) {
      return { state: 'needs a person', presses: false, choices: MeasuredAsk.choices(one) }
    }
    if (one.state === 'too close' && one.later !== null) return later(one.later)

    const came = cameOf(one, clock)
    if (came !== null) return came
    return MeasurementTold.movedLately(one, clock.now) !== null
      ? { state: 'can be asked', presses: false, choices: [Choice.why] }
      : null
  },
} as const
