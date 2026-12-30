import type { MeasurementListed, ProblemInNews, SpellKept } from '@reflex/ledger'
import { GroupOver, type State } from '@reflex/measuring'
import { Amount } from './amount.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { HowNear } from './how-near.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { MeasuredKnown } from './measured-known.ts'
import { MeasuredWords } from './measured-words.ts'
import { OnRuler } from './on-ruler.ts'
import { RoundsLine } from './rounds-line.ts'
import { Thing, type WholeThing } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** What somebody does about it: decide, wait for an agent, or nothing. */
export type WhatToDo = 'decide' | 'in hand' | 'leave'

/** Something that is measured and has a word to say, told by the one of its measurements that is worst. */
export type MeasuredRow = {
  readonly name: string
  /** Which of its measurements that is. */
  readonly worst: string
  readonly path: string
  readonly state: State
  readonly what: WhatToDo
  /** How it stands, as in `slow now and then`. */
  readonly verdict: string
  /** What it takes, as in `73 ms`. */
  readonly is: string
  /** As in `its budget is 50 ms`, or null without one. */
  readonly budget: string | null
  /** As in `1.5 times its budget`, or null where it is within it or nobody can say. */
  readonly times: string | null
  readonly ruler: OnRuler | null
  readonly says: Wording
  readonly means: string | null
  readonly line: RoundsLine
  readonly problem: WholeThing | null
  readonly ask: MeasuredAsk | null
  /** What comes of the first choice, where there is one. */
  readonly follows: Wording | null
}

type OverStill = MeasurementListed & { readonly standing: { readonly spell: SpellKept } }

const isOverStill = (one: MeasurementListed): one is OverStill => one.state === 'over'

const timesIn = (share: number): string | null => {
  const times = Number(share.toPrecision(2))
  if (times <= 1) return null
  return Number.isFinite(times) ? `${String(times)} times its budget` : null
}

const rowOf = (
  one: MeasurementListed,
  measured: MeasurementListed['latest']['measured'],
  clock: Clock,
) => {
  const { name, group, path, state, unit, means, lately, standing } = one
  const { budget } = standing
  const ruler = OnRuler.of(measured, budget, lately)
  return {
    name: group,
    worst: name,
    path,
    state,
    verdict: HowNear.says(state, [one]),
    is: Amount.of(measured, unit),
    budget: budget && `its budget is ${Amount.allowed(budget, unit)}`,
    // More is better there, so it falls short and is not so many times as much.
    times: ruler && budget && 'atMost' in budget ? timesIn(ruler.is) : null,
    ruler,
    means,
    line: RoundsLine.of(one, lately, clock),
  }
}

const whatIn = ({ mark }: WholeThing): WhatToDo => {
  if (mark === 'needs a person' || mark === 'failed') return 'decide'
  return mark === 'only counted' ? 'leave' : 'in hand'
}

/** How many of its measurements it is of, where there are several. */
const ofHowMany = (many: number, all: number): string => {
  if (all === 1) return ''
  return many === all
    ? `, in all ${Count.inDigits(all)} measurements`
    : `, in ${many} of its ${all} measurements`
}

const whatInAsk = (ask: MeasuredAsk | null): WhatToDo => {
  if (ask?.state === 'needs a person') return 'decide'
  return ask?.state === 'waiting' || ask?.state === 'in hand' ? 'in hand' : 'leave'
}

/** What a row says of one that no problem tells of. */
const saysOf = (one: MeasurementListed, inHowMany: string, clock: Clock): Wording => {
  const { state, unit, standing } = one
  const { over, of, moved } = standing
  const verdict = capital(HowNear.says(state, [one]))
  if (isOverStill(one)) {
    return say`${verdict} since ${clock.moment(one.standing.spell.began.at)}.`
  }
  if (state === 'over once')
    return say`${verdict}${inHowMany}. That may be chance: the next round tells.`
  if (state === 'worse' && moved !== null) {
    return say`${verdict}${inHowMany}. It was ${Amount.of(moved.was, unit)} until ${clock.moment(moved.at)}.`
  }
  return say`${verdict}: over its budget in ${Count.inDigits(over)} of the last ${Count.of(of, 'round')}.`
}

/** What comes of another budget, which is the first choice. */
const followsIn = ({ unit, standing: { wouldHold } }: MeasurementListed): Wording | null =>
  wouldHold &&
  say`An agent sets the budget to ${Amount.allowed(wouldHold, unit)}, which would have held 19 of the last 20 rounds.`

const looksFor = ({ before, began }: SpellKept): string => {
  const many =
    before === null || before.nth === null || began.nth === null ? 0 : began.nth - before.nth
  if (many < 1) return 'An agent looks for what did it, and repairs that.'
  return many === 1
    ? 'An agent looks at the one commit that came just before, and repairs it.'
    : `An agent looks for it in the ${Count.of(many, 'commit')} that came just before, and repairs it.`
}

export const MeasuredRow = {
  /** The problem of a group, by the measurement that is furthest over. */
  ofProblem: (
    project: string,
    problem: ProblemInNews,
    measurements: readonly MeasurementListed[],
    clock: Clock,
  ): readonly MeasuredRow[] => {
    const group = measurements.filter((one) => one.group === problem.step)
    const those = GroupOver.inOrder(group.filter(isOverStill), ({ standing }) => ({
      times: standing.timesBudget,
      budget: standing.budget,
    }))
    return those.slice(0, 1).map((worst) => {
      const { standing, unit, latest } = worst
      const row = rowOf(worst, MeasuredWords.during(worst) ?? latest.measured, clock)
      const thing = Thing.whole({ project, problem }, clock)
      const what = whatIn(thing)
      const before = standing.stretches.at(-2)
      const was = before === undefined ? '' : ` It was ${Amount.of(before.middle, unit)} before.`
      const lately = those.some((one) => one.standing.isOverNow)
        ? ''
        : ' The last round was within it.'
      return {
        ...row,
        what,
        says: say`${capital(row.verdict)} since ${clock.moment(standing.spell.began.at)}${ofHowMany(those.length, group.length)}.${was}${lately}`,
        problem: thing,
        ask: null,
        follows:
          what === 'decide'
            ? say`${looksFor(standing.spell)} ${MeasuredKnown.proof(those.map((one) => one.standing.spell))}`
            : null,
      }
    })
  },

  /** Those of a group that stand alike and that no problem tells of, by the worst of them. */
  ofThose: (
    one: MeasurementListed,
    { many, inGroup }: { readonly many: number; readonly inGroup: number },
    clock: Clock,
  ): MeasuredRow => {
    const ask = MeasuredAsk.of(one, clock)
    const row = rowOf(one, one.latest.measured, clock)
    return {
      ...row,
      what: whatInAsk(ask),
      says: saysOf(one, ofHowMany(many, inGroup), clock),
      problem: null,
      ask,
      follows: ask?.state === 'needs a person' ? followsIn(one) : null,
    }
  },

  /** What needs somebody first, then what agents do, then the rest. */
  inOrder: (rows: readonly MeasuredRow[]): readonly MeasuredRow[] =>
    (['decide', 'in hand', 'leave'] as const).flatMap((what) =>
      rows.filter((row) => row.what === what),
    ),
} as const
