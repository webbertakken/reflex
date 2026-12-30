import type { ChangedBeside } from './happenings.ts'
import { MadeOf } from './made-of.ts'

/** What changed: one event, or all kinds of something together, of which there is no page. */
export type ChangedTogether = Omit<ChangedBeside, 'at'> & {
  readonly at: string | null
  /** The addresses of the kinds that are told together, or none of what is told by itself. */
  readonly kinds: readonly string[]
  /** Which kinds changed, as in `Cpu 138, Test 75`, or null of what is told by itself. */
  readonly madeOf: string | null
}

/** What it is a kind of, as in `slot/waited` for `slot/waited/cpu`, or null of what has no kinds. */
const wholeOf = ({ at }: ChangedBeside): string | null => {
  const [category, action, type] = at.split('/')
  return type === undefined ? null : `${category}/${action}`
}

const saysKinds = (whole: string, kinds: readonly ChangedBeside[]): string | null => {
  const made = MadeOf.of(
    whole,
    kinds.map(({ name, at, counts }) => {
      const [category = '', action = '', type = ''] = at.split('/').map(decodeURIComponent)
      return { name, event: [category, action, type], count: counts.now }
    }),
  )
  return made && MadeOf.says(made)
}

const apart = (one: ChangedBeside): ChangedTogether => ({ ...one, kinds: [], madeOf: null })

/** Kinds of one thing that all went the same way are told as that thing: parts.md, "What changed". */
export const ChangedTogether = {
  of: (
    changed: readonly ChangedBeside[],
    /** How all kinds of something went together, or null where its makers have no name for that. */
    togetherAt: (whole: string) => ChangedBeside | null,
  ): readonly ChangedTogether[] => {
    return [...Map.groupBy(changed, (one) => wholeOf(one) ?? one.at)].flatMap(([whole, kinds]) => {
      const together = kinds.length < 2 ? null : togetherAt(whole)
      // Where one got worse and another better, their sum would hide both.
      const isAlike = kinds.every(({ verdict }) => verdict === together?.verdict)
      return together === null || !isAlike
        ? kinds.map(apart)
        : [
            {
              ...together,
              at: null,
              kinds: kinds.map(({ at }) => at),
              madeOf: saysKinds(together.name, kinds),
            },
          ]
    })
  },
} as const
