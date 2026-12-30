import type { HeldAgainst } from './held-against.ts'
import { SaidOften } from './said-often.ts'
import type { Stretch } from './stretch.ts'
import type { Wording } from './wording.ts'

/** What a page answers, as the one large number at its top: docs/specs/004-interface-design/parts.md, "One large number". */
export type Answered = {
  /** What it is of, as its makers call it. */
  readonly name: string
  readonly number: string
  /** What the number counts and in which time, as in `times in 24 hours`. */
  readonly of: string
  /** How it stands beside the time before, or null where nobody can tell. */
  readonly beside: Wording | null
}

export const Answered = {
  of: (
    name: string,
    counts: Pick<HeldAgainst, 'now' | 'was' | 'partly'>,
    when: Pick<Stretch, 'within' | 'than'>,
    /** The number and what it counts, where its makers have a word for that. */
    { number, noun }: { readonly number: string; readonly noun: string | null },
  ): Answered => ({
    name,
    number,
    of: noun === null ? when.within : `${noun} ${when.within}`,
    beside: SaidOften.beside(counts, when),
  }),
} as const
