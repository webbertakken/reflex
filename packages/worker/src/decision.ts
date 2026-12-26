import type { Decided } from '@reflex/handover'
import type { Done, Kept, Refused } from '@reflex/ledger'
import { fields, Reader, shortText, wholeNumber, type Reading } from '@reflex/reading'
import * as v from 'valibot'

const CHOICE = 'has to be 0, 1 or 2, or nothing to take it back'

const aboutProblem = Reader.by(
  v.variant(
    'does',
    [
      fields({ does: v.picklist(['repair', 'only count', 'undo']) }),
      fields({
        does: v.literal('choose'),
        choice: v.pipe(
          v.string(CHOICE),
          v.transform((nth) => (nth === '' ? null : Number(nth))),
          v.nullable(wholeNumber(0, 2, CHOICE)),
        ),
      }),
    ],
    'has to be repair, only count, undo or choose',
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

/** What a person decided, as a form or a program tells it: docs/specs/008-tasks/tasks.md. */
export const Decision = {
  read: (about: Decided['about'], form: string): Reading<Decided> => {
    const told = Object.fromEntries(new URLSearchParams(form))
    return about === 'trust'
      ? withAbout(about, aboutTrust(told))
      : withAbout(about, aboutProblem(told))
  },

  /** Does what was decided in the ledger of its product, or says why not. */
  carryOut: (
    kept: Pick<Kept, 'decide' | 'act' | 'trust'>,
    decided: Decided,
    now: number,
  ): Done | Refused => {
    if (decided.about === 'trust') return kept.trust(decided.kind, decided.does)
    if (decided.does !== 'choose') return kept.decide(decided.about, decided.does, now)

    const { about, choice } = decided
    const outcome = kept.act(about, { does: 'choose', choice }, now)
    return 'refused' in outcome ? outcome : { done: true }
  },
} as const
