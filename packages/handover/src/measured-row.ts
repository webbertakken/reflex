import type { MeasuredWhole, MeasurementListed, ProblemInNews, SpellKept } from '@reflex/ledger'
import { GroupOver, type State } from '@reflex/measuring'
import { Amount } from './amount.ts'
import { Best } from './best.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import { HowNear } from './how-near.ts'
import { Later } from './later.ts'
import { MeasuredAsk } from './measured-ask.ts'
import { MeasuredKnown } from './measured-known.ts'
import { MeasuredWords } from './measured-words.ts'
import { OnRuler } from './on-ruler.ts'
import { RoundsLine } from './rounds-line.ts'
import { Thing, type WholeThing } from './thing.ts'
import { say, Wording } from './wording.ts'

/** What somebody does about it: decide now or later, wait for an agent, or nothing. */
export type WhatToDo = 'decide' | 'can wait' | 'in hand' | 'leave'

/** The order in which they stand. */
const WHAT_TO_DO = ['decide', 'can wait', 'in hand', 'leave'] as const satisfies readonly WhatToDo[]

const HEADS = {
  decide: 'Decide',
  'can wait': 'Can wait',
  'in hand': 'Agents are on it',
  leave: 'Nothing to decide',
} as const satisfies Readonly<Record<WhatToDo, string>>

/** What something is beside its budget. */
export type MeasuredNear = {
  readonly state: State
  /** How it stands, as in `slow now and then`. */
  readonly verdict: string
  /** What it takes, as in `73 ms`. */
  readonly is: string
  /** Which of its rounds say so, as in `the middle of 21 rounds`. */
  readonly of: string
  /** As in `its budget is 50 ms`, or null without one. */
  readonly budget: string | null
  /** As in `1.5 times its budget`, or null where it is within it or nobody can say. */
  readonly times: string | null
  readonly ruler: OnRuler | null
}

/** Something that is measured and has a word to say, told by the one of its measurements that is worst. */
export type MeasuredRow = MeasuredNear & {
  readonly name: string
  /** Which of its measurements that is. */
  readonly worst: string
  readonly path: string
  readonly what: WhatToDo
  readonly says: Wording
  readonly means: string | null
  readonly line: RoundsLine
  readonly problem: WholeThing | null
  readonly ask: MeasuredAsk | null
}

type OverStill = MeasurementListed & { readonly standing: { readonly spell: SpellKept } }

const isOverStill = (one: MeasurementListed): one is OverStill => one.state === 'over'

const timesIn = (share: number): string | null => {
  const times = Number(share.toPrecision(2))
  if (times <= 1) return null
  return Number.isFinite(times) ? `${String(times)} times its budget` : null
}

/** What one is beside its budget: by the rounds since it went over, or else by the last one. */
const nearOf = (one: MeasurementListed): MeasuredNear => {
  const { state, unit, standing } = one
  const { budget, spell } = standing
  const during = state === 'over' ? MeasuredWords.during(one) : null
  const measured = MeasuredWords.takes(one)
  const ruler = OnRuler.of(measured, budget)
  return {
    state,
    verdict: HowNear.says(state, [one]),
    is: Amount.of(measured, unit),
    of:
      during === null || spell === null
        ? 'in its last round'
        : `the middle of ${Count.of(spell.of - spell.within, 'round')}`,
    // What is slow now and then may be told by a round that was not.
    budget:
      budget &&
      `${state === 'too close' && Number(ruler?.is) <= 1 ? 'within its budget of' : 'its budget is'} ${Amount.allowed(budget, unit)}`,
    // More is better there, so it falls short and is not so many times as much.
    times: ruler && budget && 'atMost' in budget ? timesIn(ruler.is) : null,
    ruler,
  }
}

const rowOf = (one: MeasurementListed, clock: Clock) => ({
  ...nearOf(one),
  name: one.group,
  worst: one.name,
  path: one.path,
  means: one.means,
  line: RoundsLine.of(one, one.lately, clock),
})

const whatIn = ({ mark, presses }: WholeThing): WhatToDo => {
  if (mark === 'needs a person' || mark === 'failed') return presses ? 'decide' : 'can wait'
  return mark === 'only counted' ? 'leave' : 'in hand'
}

/** How many of its measurements it is of, where there are several. */
const ofHowMany = (many: number, all: number): string => {
  if (all === 1) return ''
  if (many === 2 && all === 2) return ', in both ways it is measured'
  return many === all
    ? `, in all ${Count.inDigits(all)} ways it is measured`
    : `, in ${many} of the ${all} ways it is measured`
}

const whatInAsk = (ask: MeasuredAsk | null): WhatToDo => {
  if (ask?.state === 'needs a person') return ask.presses ? 'decide' : 'can wait'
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

const looksFor = ({ before, began }: SpellKept): string => {
  const many =
    before === null || before.nth === null || began.nth === null ? 0 : began.nth - before.nth
  if (many < 1) return 'An agent looks for what did it, and repairs that.'
  return many === 1
    ? 'An agent looks at the one commit that came just before, and repairs it.'
    : `An agent looks for it in the ${Count.of(many, 'commit')} that came just before, and repairs it.`
}

/** What comes of its repair, by what the rounds of all its measurements tell. */
const repairBrings = (measured: MeasuredWhole): readonly string[] => {
  const open = MeasuredWords.open(measured)
  const { furthest } = measured
  if (furthest === null || open.length === 0) return []
  const proof = Wording.text(MeasuredKnown.proof(open))
  return [`${looksFor(furthest.standing.spell)} ${proof}`]
}

/** Its choices with what comes of each and which is best, as on every page that has them. */
const chosenFrom = (thing: WholeThing, problem: ProblemInNews): WholeThing => {
  const { choices, withoutYou } = thing
  if (!problem.measured || choices === undefined || withoutYou === undefined) return thing
  const [brings] = repairBrings(problem.measured)
  const told = choices.map((one) =>
    one.name === 'repair' && brings !== undefined ? { ...one, brings } : one,
  )
  return Later.told({ ...thing, withoutYou, choices: Best.among(told, problem) }, problem.measured)
}

export const MeasuredRow = {
  near: nearOf,

  /** A problem of what is measured, with what comes of each of its choices. */
  chosenFrom,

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
      const { standing, unit } = worst
      const row = rowOf(worst, clock)
      const thing = chosenFrom(Thing.whole({ project, problem }, clock), problem)
      const before = standing.stretches.at(-2)
      const was = before === undefined ? '' : ` It was ${Amount.of(before.middle, unit)} before.`
      return {
        ...row,
        what: whatIn(thing),
        says: say`${capital(row.verdict)} since ${clock.moment(standing.spell.began.at)}${ofHowMany(those.length, group.length)}.${was}`,
        problem: thing,
        ask: null,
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
    const row = rowOf(one, clock)
    return {
      ...row,
      what: whatInAsk(ask),
      says: saysOf(one, ofHowMany(many, inGroup), clock),
      problem: null,
      ask,
    }
  },

  whatToDo: WHAT_TO_DO,
  heads: HEADS,

  /** What needs somebody first, then what can wait, what agents do, and the rest. */
  inOrder: (rows: readonly MeasuredRow[]): readonly MeasuredRow[] =>
    WHAT_TO_DO.flatMap((what) => rows.filter((row) => row.what === what)),
} as const
