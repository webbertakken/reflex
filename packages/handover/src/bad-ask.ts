import { FactAt, type BadFelt, type BadNow, type Vital } from '@reflex/ledger'
import { BadTold } from './bad-told.ts'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { InHand, type Said } from './in-hand.ts'
import type { AskingThing, Thing } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** What was left needs a person again once it comes so many times as often. */
const LIFTS_AT = 2

type Left = NonNullable<BadNow['left']>

/** How it stands with something bad that hits enough for a decision. */
type Standing =
  | { readonly is: 'new' | 'waits for an agent' | 'in hand' }
  /** An agent found out why, and somebody decides what becomes of it. */
  | { readonly is: 'answered'; readonly fact: FactAt; readonly said: (clock: Clock) => Said }
  /** Somebody left it, and in the second case it comes twice as often since. */
  | { readonly is: 'left' | 'back'; readonly left: Left }

const NEEDS: ReadonlySet<Standing['is']> = new Set(['new', 'answered', 'back'])

const standingOf = ({ count, left, asked }: BadFelt): Standing => {
  if (left !== null) return { is: count < LIFTS_AT * left.count ? 'left' : 'back', left }
  if (asked === null) return { is: 'new' }
  const { fact, task } = asked
  if (task.state === 'answered') {
    return { is: 'answered', fact, said: (clock) => InHand.answered(task, clock) }
  }
  return { is: task.state === 'in hand' ? 'in hand' : 'waits for an agent' }
}

const WORDS: Readonly<Record<Exclude<Standing['is'], 'left'>, string>> = {
  new: 'It waits for you.',
  answered: 'An agent found out why, and it waits for you.',
  back: 'You left it, and it comes twice as often now. It waits for you.',
  'waits for an agent': 'It waits for an agent that finds out why.',
  'in hand': 'An agent looks into it.',
}

const later = (without: string) => ({
  ...Choice.later,
  brings: `${without} ${Choice.untilThen.pressing}`,
})

const choicesOf = ({ is }: Standing, without: string): AskingThing['choices'] =>
  is === 'answered'
    ? [Choice.leave, Choice.lookAgain, later(without)]
    : [
        {
          ...Choice.why,
          because: is === 'back' ? 'it comes twice as often' : 'nobody has looked into it yet',
        },
        Choice.leave,
        later(without),
      ]

/** As in `You left it at 225 a day.` */
const leftAt = ({ count }: Left): string => `You left it at ${Count.inDigits(count)} a day.`

/** What somebody who decides reads beside it: the answer of an agent, or how it went since it was left. */
const knownOf = (
  standing: Standing,
  { event, day, count }: BadFelt,
  clock: Clock,
): Pick<AskingThing, 'fact' | 'said' | 'stands'> => {
  if (standing.is === 'answered') {
    // It stands at the day on which somebody asked.
    return {
      fact: FactAt.address(standing.fact),
      said: InHand.short(standing.said(clock)),
    }
  }
  const fact = BadTold.askAt(event, day)
  return standing.is === 'back'
    ? { fact, stands: say`${leftAt(standing.left)} It is ${Count.inDigits(count)} now.` }
    : { fact }
}

/** What the makers of a project call bad, as something to decide: docs/specs/004-interface-design/parts.md, "Something bad". */
export const BadAsk = {
  /** Of the fact itself, with from when on it asks again. */
  leftFor: ({ at, count }: Left, clock: Clock): Wording =>
    say`You left it ${clock.ago(at)}, at ${Count.inDigits(count)} a day. Reflex asks you again from ${Count.inDigits(LIFTS_AT * count)} a day on.`,

  needsOne: (bad: BadFelt): boolean => NEEDS.has(standingOf(bad).is),

  /** How it stands, for where it is told in passing. */
  stands: (bad: BadFelt): string => {
    const standing = standingOf(bad)
    return standing.is === 'left' ? leftAt(standing.left) : WORDS[standing.is]
  },

  /** How bad it is, by how often it came, which share that is, and what became of it. */
  harm: (bad: BadFelt, counts: Vital['counts']): NonNullable<Thing['harm']> => {
    const [often, became] = [BadTold.often(bad, counts), BadTold.became(bad.count, bad.became)]
    return {
      is: 'goes on',
      says: say`${often}.${became === null ? '' : ` ${became}`}`,
      brief: say`${often}.`,
    }
  },

  of: (project: string, counts: Vital['counts'], bad: BadFelt, clock: Clock): AskingThing => {
    const standing = standingOf(bad)
    const without =
      standing.is === 'answered' ? 'It goes on as it is.' : 'It goes on, and nobody looks into it.'
    return {
      project,
      mark: 'needs a person',
      presses: true,
      says: say`${bad.name}.`,
      harm: BadAsk.harm(bad, counts),
      ...knownOf(standing, bad, clock),
      withoutYou: say`${without}`,
      choices: choicesOf(standing, without),
    }
  },
} as const
