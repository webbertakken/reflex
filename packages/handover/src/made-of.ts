import type { ProjectEvent } from '@reflex/counting'
import type { CalledEvent } from '@reflex/messages'
import { capital } from './capital.ts'
import { Count } from './count.ts'
import { withProperNames } from './proper-names.ts'

/** So many kinds are told by name. */
const MOST = 3

/** Several words that a program writes as one, as in `beforeRoundSix`. */
const JOINED = /^[a-z\d]*(?:[A-Z][a-z\d]+)+$/

const TURNS_CAPITAL = /(?<=[a-z\d])(?=[A-Z])/g

/** What a number is made of, the most frequent first. */
export type MadeOf = {
  readonly kinds: readonly { readonly name: string; readonly count: number }[]
  /** How often all other kinds came. */
  readonly others: number
}

type Kind = Pick<CalledEvent, 'name'> & { readonly event: ProjectEvent; readonly count: number }

/** As in `before round six` for `BeforeRoundSix`, and any other word as it is. */
export const inWords = (word: string): string =>
  withProperNames(
    JOINED.test(word) && word.search(TURNS_CAPITAL) > 0
      ? word.replaceAll(TURNS_CAPITAL, ' ').toLowerCase()
      : word,
  )

/** What tells a kind from the whole that it is of, or null where nobody has a word for that. */
const wordFor = (whole: string, { name, event }: Kind): string | null => {
  const [, , type] = event
  if (name === whole || type === undefined) return null
  // Without a name of its own it is called by the words of its event.
  if (name === event.join(' ')) return inWords(type)
  if (!name.startsWith(whole)) return name
  return inWords(name.slice(whole.length).replace(/^[\s·:,]+/, ''))
}

/** What a number is made of: docs/specs/004-interface-design/parts.md, "The clock". */
export const MadeOf = {
  /** Null where nobody can tell its kinds apart. */
  of: (whole: string, all: readonly Kind[]): MadeOf | null => {
    const kinds = all
      .filter(({ count }) => count > 0)
      .toSorted((one, other) => other.count - one.count)
      .flatMap((kind) => {
        const name = wordFor(whole, kind)
        return name === null ? [] : [{ name: capital(name), count: kind.count }]
      })
    // The last one has a name of its own where it would be the only other.
    const shown = kinds.slice(0, kinds.length === MOST + 1 ? MOST + 1 : MOST)
    const others = kinds.slice(shown.length).reduce((sum, { count }) => sum + count, 0)
    return kinds.length === 0 ? null : { kinds: shown, others }
  },

  /** As in `Cut off by a restart 187, Stopped by a quota 17`, or `Only cut off by a restart`. */
  says: ({ kinds, others }: MadeOf): string => {
    const [only, ...more] = kinds
    if (only !== undefined && more.length === 0) return `Only ${only.name}`
    const each = kinds.map(({ name, count }) => `${name} ${Count.inDigits(count)}`)
    return `${each.join(', ')}${others > 0 ? ` and ${Count.of(others, 'other')}` : ''}`
  },
} as const
