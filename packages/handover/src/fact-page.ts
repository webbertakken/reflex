import { FactAt, type ByCause, type FactNow } from '@reflex/ledger'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Fact } from './fact.ts'
import { capital, Handover, listed } from './handover.ts'
import { InHand, type Said } from './in-hand.ts'
import { Story, type Done } from './story.ts'
import { Times } from './times.ts'
import { Why } from './why.ts'
import { say, type Wording } from './wording.ts'

/** What a fact says at its own address: docs/specs/004-interface-design/parts.md, "A fact". */
export type FactPage = {
  readonly project: string
  /** What people and agents call it by, as in `harbour/51/errors`. */
  readonly address: string
  readonly number?: number
  readonly says: Wording
  /** What somebody asked there, with the number that stood there then. */
  readonly asks?: Wording
  readonly about: Wording
  /** How it is counted. */
  readonly how: string
  /** What came of asking why, when somebody did. */
  readonly stands?: Wording
  readonly said?: Said
  readonly choices: readonly Choice[]
  /** By whom it was asked, taken and answered, once an agent had it. */
  readonly done: readonly Done[]
}

const choicesOf = ({ fact, why }: FactNow, now: number): readonly Choice[] => {
  const isOfFault = 'fault' in fact
  if (why === null) return [isOfFault ? Choice.investigate : Choice.why]
  if (why.task.state === 'answered') return [isOfFault ? Choice.investigateAgain : Choice.whyAgain]

  const back = InHand.toTakeBack(why.task, now)
  return back === null ? [] : [back]
}

const BY = { person: 'a person', pipeline: 'a pipeline', agent: 'an agent' } as const

/** Who did it, as in `2 times by a person, and 1 time by an agent`. */
const doneBy = (by: ByCause): Wording =>
  listed(
    (['person', 'pipeline', 'agent'] as const)
      .filter((cause) => by[cause] > 0)
      .map((cause) => say`${Count.of(by[cause], 'time')} by ${BY[cause]}`),
  )

const aboutOf = (now: FactNow, clock: Clock): Wording => {
  const { fact, about, value } = now
  if (about !== null) {
    if (!('event' in fact)) return Handover.about(about)
    const within = Times.within(fact, clock.now)
    // Asked, its name stands in the question above it.
    const its =
      now.why === null ? say`${Handover.about(about)}, ${within}` : say`${capital(within)}`
    if (value === 0) return say`${its}: it did not happen.`
    return now.by === null ? say`${its}.` : say`${its}: ${doneBy(now.by)}.`
  }
  if ('problem' in fact || 'fault' in fact || 'event' in fact) {
    return say`Its last line was forgotten.`
  }
  const within = Times.within(fact, clock.now)
  // The question that stands above it says the same.
  if (now.why !== null) return say``
  const by = fact.way === undefined ? '' : `by ${fact.way} `
  return fact.name === 'folders'
    ? say`The folders that it was run on ${by}${within}.`
    : say`Who used it ${by}${within}.`
}

const ofWhy = (now: FactNow, clock: Clock): Pick<FactPage, 'asks' | 'stands' | 'said'> => {
  const { why } = now
  if (why === null) return {}

  const [asked, stands] = [Why.asked(why, now, clock), Why.stands(why, clock)]
  const said = InHand.asking(why.task, clock)?.said ?? InHand.said(why.task, clock)
  return {
    asks: Why.asks({ ...why, about: now.about }, now.users, clock),
    stands: stands === null ? asked : say`${asked} ${stands}`,
    ...(said === null ? {} : { said }),
  }
}

/** What was done, without the words that stand above it already. */
const doneOf = ({ history }: FactNow, said: Said | undefined, clock: Clock): readonly Done[] =>
  Story.of(history, clock).map(({ said: words, ...done }) =>
    words === undefined || words === said?.words ? done : { ...done, said: words },
  )

export const FactPage = {
  of: (project: string, now: FactNow, clock: Clock): FactPage => {
    const { fact, users, value, why } = now
    const [asking, asked] = [why && InHand.asking(why.task, clock), ofWhy(now, clock)]
    return {
      project,
      address: `${project}/${FactAt.address(fact)}`,
      ...('problem' in fact ? { number: fact.problem } : {}),
      says: say`${capital(Fact.says(fact, value, users))}`,
      about: aboutOf(now, clock),
      how: Fact.how(fact.name),
      ...asked,
      choices: asking?.choices ?? choicesOf(now, clock.now),
      done: doneOf(now, asked.said, clock),
    }
  },
} as const
