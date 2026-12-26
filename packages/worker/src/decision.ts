import { Choice, type Decided } from '@reflex/handover'
import type { Done, Kept, Refused } from '@reflex/ledger'
import { fields, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import * as v from 'valibot'

const CHOICE = 'has to be 0, 1 or 2, or nothing to take it back'

const choosing = fields({
  does: v.literal('choose'),
  choice: v.pipe(
    v.string(CHOICE),
    v.transform((nth) => (nth === '' ? null : Number(nth))),
    v.nullable(wholeNumber(0, 2, CHOICE)),
  ),
})

const aboutProblem = Reader.by(
  v.variant(
    'does',
    [fields({ does: v.picklist(['repair', 'only count', 'undo']) }), choosing],
    'has to be repair, only count, undo or choose',
  ),
  () => true,
)

const aboutFact = Reader.by(
  v.variant(
    'does',
    [fields({ does: v.picklist(['why', 'undo']) }), choosing],
    'has to be why, undo or choose',
  ),
  () => true,
)

const aboutTrust = Reader.by(
  fields({ does: v.picklist(['yes', 'no', 'undo'], 'has to be yes, no or undo'), kind: shortText }),
  () => true,
)

const withAbout = <const About, Told>(
  about: About,
  reading: Reading<Told>,
): Reading<Told & { readonly about: About }> =>
  'refused' in reading ? reading : { read: { about, ...reading.read } }

const TAKE_BACK = { does: 'take back' } as const

const chosenIn = ({ choice }: { readonly choice: number | null }) =>
  ({ does: 'choose', choice }) as const

const doneBy = (outcome: object | Refused): Done | Refused =>
  'refused' in outcome ? outcome : { done: true }

/** What a person decided, as a form or a program tells it: docs/specs/008-tasks/tasks.md. */
export const Decision = {
  read: (about: Decided['about'], form: string): Reading<Decided> => {
    const told = Object.fromEntries(new URLSearchParams(form))
    if (about === 'trust') return withAbout(about, aboutTrust(told))
    return typeof about === 'number'
      ? withAbout(about, aboutProblem(told))
      : withAbout(about, aboutFact(told))
  },

  /** Does what was decided in the ledger of its product, or says why not. */
  carryOut: (
    kept: Pick<Kept, 'decide' | 'act' | 'trust' | 'askWhy' | 'actOnWhy'>,
    decided: Decided,
    now: number,
  ): Done | Refused => {
    if (decided.about === 'trust') return kept.trust(decided.kind, decided.does)
    if (Choice.isAtFact(decided)) {
      const { about } = decided
      if (decided.does === 'why') return kept.askWhy(about, now)
      return doneBy(kept.actOnWhy(about, 'choice' in decided ? chosenIn(decided) : TAKE_BACK, now))
    }
    if (decided.does !== 'choose') return kept.decide(decided.about, decided.does, now)

    return doneBy(kept.act(decided.about, chosenIn(decided), now))
  },
} as const
