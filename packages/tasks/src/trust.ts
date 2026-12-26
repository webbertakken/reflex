/** How many repairs of a kind have to hold, one after the other, before a person is asked. */
const ENOUGH = 5

const MOST_IN_A_DAY = 3

const DAY_IN_MS = 86_400_000

/** What a kind of repair has earned: docs/specs/008-tasks/tasks.md, "Trust". */
export type Trust = {
  /** How many were proven since the last one that did not hold. */
  readonly held: number
  /** What a person said, once they were asked whether the next may go without them. */
  readonly said: 'yes' | 'no' | null
  /** When tasks of this kind went by themselves, as far as the limit of a day goes back. */
  readonly went: readonly number[]
}

/** The trust as it is now, or why nothing changed, in words for whoever tried. */
export type TrustOutcome = { readonly trust: Trust } | { readonly refused: string }

const none: Trust = { held: 0, said: null, went: [] }

export const Trust = {
  /** What every kind of repair begins with. */
  none,

  /** After a repair of this kind was proven. */
  proven: (trust: Trust): Trust => ({ ...trust, held: trust.held + 1 }),

  /** After one did not hold, which takes a yes back and lets the counting begin again. */
  failed: (trust: Trust): Trust => ({ ...trust, held: 0, said: null }),

  /** Whether to ask a person if the next may go without them. */
  asks: ({ held, said }: Trust): boolean => held >= ENOUGH && said === null,

  /**
   * After a person said yes, or no, which also takes a yes back. Undo takes back what was said, so
   * that the question stands again.
   */
  answer: (trust: Trust, said: 'yes' | 'no' | 'undo'): TrustOutcome => {
    if (said === 'undo') return { trust: { ...trust, said: null } }
    if (trust.held >= ENOUGH) return { trust: { ...trust, said } }

    return said === 'no'
      ? { trust }
      : { refused: 'five repairs of this kind in a row have to hold first' }
  },

  /** The trust after a task went by itself, or null when this one has to wait for a person. */
  letGo: (trust: Trust, now: number): Trust | null => {
    const went = trust.went.filter((at) => now - at < DAY_IN_MS)

    return trust.said === 'yes' && went.length < MOST_IN_A_DAY
      ? { ...trust, went: [...went, now] }
      : null
  },
} as const
