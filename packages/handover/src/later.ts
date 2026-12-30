import type { ProblemInNews } from '@reflex/ledger'
import { Choice } from './choice.ts'
import { MeasuredKnown } from './measured-known.ts'
import { MeasuredWords } from './measured-words.ts'
import type { AskingThing } from './thing.ts'
import { Wording } from './wording.ts'

type Left = Pick<AskingThing, 'said' | 'kind' | 'presses' | 'withoutYou'>

/** Until when it stays so, or null where what happens without a person says that already. */
const untilOf = (
  { said, kind, presses }: Left,
  measured: ProblemInNews['measured'],
): string | null => {
  const { asked, pressing, waiting } = Choice.untilThen
  if (kind !== undefined) return null
  if (said !== undefined) return asked
  // Nothing fails at a budget, so it never moves up by itself.
  if (measured) {
    const open = MeasuredWords.open(measured)
    return open.length > 0 && MeasuredKnown.toProve(open).within > 0 ? null : pressing
  }
  return presses ? pressing : waiting
}

export const Later = {
  /** What Later leaves as it is, and until when. */
  brings: (thing: Left, measured: ProblemInNews['measured'] = null): string =>
    [Wording.text(thing.withoutYou), untilOf(thing, measured)]
      .filter((one) => one !== null)
      .join(' '),

  /** It stands beside Later, as what each choice brings does. */
  told: <One extends AskingThing>(thing: One, measured: ProblemInNews['measured'] = null): One => {
    const brings = Later.brings(thing, measured)
    return {
      ...thing,
      choices: thing.choices.map((one) => {
        if (one.asks !== null) return one
        const { brief: _, ...rest } = one
        // What is over its budget may close by itself, which no brief word says.
        return measured ? { ...rest, brings } : { ...one, brings }
      }),
    }
  },
} as const
