import { FactAt, type FactNow } from '@reflex/ledger'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { Fact } from './fact.ts'
import { capital } from './handover.ts'
import { InHand, type Said } from './in-hand.ts'
import { aboutIn } from './thing.ts'
import { Times } from './times.ts'
import { Why } from './why.ts'
import { say, type Wording } from './wording.ts'

/** What a fact says at its own address: docs/specs/004-interface-design/parts.md, "A fact". */
export type FactPage = {
  readonly product: string
  /** What people and agents call it by, as in `harbour/51/errors`. */
  readonly address: string
  readonly number?: number
  readonly says: Wording
  readonly about: Wording
  /** How it is counted. */
  readonly how: string
  /** What came of asking why, when somebody did. */
  readonly stands?: Wording
  readonly said?: Said
  readonly choices: readonly Choice[]
}

const withinOf = (fact: FactAt, now: number): string =>
  'problem' in fact ? '' : Times.within(fact, now)

const choicesOf = ({ why }: FactNow, now: number): readonly Choice[] => {
  if (why === null) return [Choice.why]
  if (why.task.state === 'answered') return [Choice.whyAgain]

  const back = InHand.toTakeBack(why.task, now)
  return back === null ? [] : [back]
}

const ofWhy = (now: FactNow, clock: Clock) => {
  const { why } = now
  if (why === null) return {}

  const [asked, stands] = [Why.asked(why, now, clock), Why.stands(why, clock)]
  const said = InHand.asking(why.task, clock)?.said ?? InHand.said(why.task, clock)
  return {
    stands: stands === null ? asked : say`${asked} ${stands}`,
    ...(said === null ? {} : { said }),
  }
}

export const FactPage = {
  of: (product: string, now: FactNow, clock: Clock): FactPage => {
    const { fact, users, value, about, why } = now
    const asking = why && InHand.asking(why.task, clock)
    return {
      product,
      address: `${product}/${FactAt.address(fact)}`,
      ...('problem' in fact ? { number: fact.problem } : {}),
      says: say`${capital(Fact.says(fact, value, users))}`,
      about: aboutIn(about) ?? say`Who used it ${withinOf(fact, clock.now)}.`,
      how: Fact.how(fact.name),
      ...ofWhy(now, clock),
      choices: asking?.choices ?? choicesOf(now, clock.now),
    }
  },
} as const
