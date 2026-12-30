import type { PeopleCame, Vital } from '@reflex/ledger'

/** The word for one, and that for many. */
export type Words = readonly [one: string, more: string]

const WHO = {
  visitors: ['visitor', 'visitors'],
  visits: ['visit', 'visits'],
  repositories: ['repository', 'repositories'],
} as const satisfies Record<PeopleCame['counts'] | 'repositories', Words>

/** What is one by its name, as `The daily run`, of which nobody can say how many there were. */
const isOne = (name: string): boolean => /^(?:the|an?) /i.test(name)

/** A name of the makers can be any words, so only a plain plural is undone. */
const madeOne = (name: string): string => name.replace(/(?<!s|ie|[hosxz]e)s$/, '')

export const VitalWords = {
  who: WHO,

  isOne,

  /** One and many of what a project is there for. */
  namesOf: (counts: Vital['counts']): Words => {
    if (typeof counts === 'string') return WHO[counts]
    const name = counts.group.toLowerCase()
    const words = VitalWords.ofGroup(counts.called, name)
    if (words !== null) return words
    return isOne(name) ? [`time ${name}`, `times ${name}`] : [madeOne(name), name]
  },

  /** What a group counts, by what its makers say or by a name that says who came. Null of any other: a title is no noun. */
  ofGroup: (called: Words | null, name: string): Words | null => {
    const [, who] = /^(?:all )?(visitors|visits)$/i.exec(name) ?? []
    if (called !== null || who === undefined) return called
    return who.toLowerCase() === 'visitors' ? WHO.visitors : WHO.visits
  },
} as const
