import type { PeopleCame } from '@reflex/ledger'

/** The word for one, and that for many. */
export type Words = readonly [one: string, more: string]

const WHO = {
  visitors: ['visitor', 'visitors'],
  visits: ['visit', 'visits'],
  repositories: ['repository', 'repositories'],
} as const satisfies Record<PeopleCame['counts'] | 'repositories', Words>

export const VitalWords = {
  who: WHO,

  /** What a group counts, by what its makers say or by a name that says who came. Null of any other: a title is no noun. */
  ofGroup: (called: Words | null, name: string): Words | null => {
    const [, who] = /^(?:all )?(visitors|visits)$/i.exec(name) ?? []
    if (called !== null || who === undefined) return called
    return who.toLowerCase() === 'visitors' ? WHO.visitors : WHO.visits
  },
} as const
