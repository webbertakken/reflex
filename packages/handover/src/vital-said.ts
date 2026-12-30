import { Count } from './count.ts'
import { capital } from './handover.ts'
import type { GroupThere, Happenings, HeldAgainst } from './happenings.ts'
import { HowMuch } from './how-much.ts'
import { say, type Wording } from './wording.ts'

/** What a project is there for, in one number: the first group of which anything came. */
export type VitalSaid = {
  /** As in `1,884 turns in 24 hours, 12 % more than the day before.` */
  readonly says: Wording
  readonly name: string
  readonly now: number
  /** What stands behind the number: the word for one where it is one. */
  readonly of: string
  /** The same beside the time before, as far as that is known. */
  readonly counts: HeldAgainst
  readonly each: readonly number[]
  readonly before: readonly number[] | null
}

/** Makers may call things by any word, so only a plain plural is undone. */
const PLURAL = /(?<!s|ie|[hosxz]e)s$/

/** As in `turns`, `one turn` and `one file sent`: a name within a sentence, by one where there is one. */
export const nounOf = (name: string, count: number): string => {
  const noun = name.toLowerCase().replace(/^all /, '')
  if (count !== 1) return noun
  if (noun === 'repositories') return 'repository'
  const [first = '', ...others] = noun.split(' ')
  return noun.endsWith('s')
    ? noun.replace(PLURAL, '')
    : [first.replace(PLURAL, ''), ...others].join(' ')
}

/** What nobody named is called as the one thing in it, where there is no other. */
const calledOf = ({ all }: Happenings, { name, means, events }: GroupThere): string => {
  const [only, ...others] = all.filter(({ at }) => events.includes(at))
  return means === null && only !== undefined && others.length === 0 ? only.is.name : name
}

export const VitalSaid = {
  groupOf: ({ groups }: Happenings): GroupThere | undefined =>
    groups.find(({ isQuiet }) => !isQuiet) ?? groups[0],

  /** Null of a project in which nothing happened yet. */
  of: (its: Happenings): VitalSaid | null => {
    const group = VitalSaid.groupOf(its)
    if (group === undefined) return null

    const { stretch } = its
    const { now, was, says, turn, course, counts, called } = group
    // A group is called by its question, such as Playing, and what its number counts by what came.
    const [only, ...others] = counts ?? []
    const name = only !== undefined && others.length === 0 ? only : calledOf(its, group)
    const [one, many] = called ?? [nounOf(name, 1), nounOf(name, 0)]
    const beside = was === null ? '' : HowMuch.beside(now, was, stretch.than)
    return {
      name: many,
      now,
      of: now === 1 ? one : many,
      counts: { now, was, says, turn },
      says: say`${
        // What nobody named is no word for so many of it.
        group.means === null
          ? `${capital(name)}: ${Count.inDigits(now)}`
          : `${now === 0 ? 'No' : Count.inDigits(now)} ${now === 1 ? one : many}`
      } ${stretch.within}${beside}.`,
      each: stretch.each(course),
      before: stretch.before(course),
    }
  },
} as const
