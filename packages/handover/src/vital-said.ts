import type { Course } from '@reflex/counting'
import { capital } from './handover.ts'
import type { GroupThere, Happenings, HeldAgainst } from './happenings.ts'
import { SaidOften } from './said-often.ts'
import type { Wording } from './wording.ts'

/** What a project is there for, in one number. */
export type VitalSaid = {
  /** As in `1,884 turns in 24 hours, 12 % more than the day before.` */
  readonly says: Wording
  readonly title: string
  /** The word for many of it, or null where its makers have none. A title is no noun. */
  readonly noun: string | null
  readonly now: number
  /** What stands behind the number: the word for one where it is one. */
  readonly of: string
  readonly counts: HeldAgainst
  readonly course: Course
  readonly each: readonly number[]
  readonly before: readonly number[] | null
}

type Words = readonly [one: string, more: string]

/** Who came is what a site is there for, whoever counts it. */
const WHO_CAME: readonly (readonly [title: RegExp, words: Words])[] = [
  [/^(all )?visitors$/i, ['visitor', 'visitors']],
  [/^(all )?visits$/i, ['visit', 'visits']],
]

/** What a group is called where its number is one thing alone, and what it is one of. */
const titleOf = ({ all }: Happenings, { name, means, total, counts }: GroupThere) => {
  const [counted, ...others] = counts ?? []
  const [only, ...more] = all.filter(({ at }) => total.includes(at)).map(({ is }) => is.name)
  // What nobody named is called as the one thing in it, where there is no other.
  const lone = means === null && more.length === 0 ? only : undefined
  const one = counts === null ? lone : others.length === 0 ? counted : undefined
  return { title: capital(one ?? name), isOne: one !== undefined }
}

const wordsOf = (group: GroupThere, title: string): Words | null =>
  group.called ?? WHO_CAME.find(([one]) => one.test(title))?.[1] ?? null

/** The group of its makers that says who came, or else the first one of which something came. */
const firstOf = (its: Happenings) => {
  const named = its.groups
    .filter(({ steps }) => steps === null)
    .map((group) => {
      const { title, isOne } = titleOf(its, group)
      const isWhoCame = WHO_CAME.some(([one]) => one.test(title))
      return { group, title, isOne, isWhoCame, words: wordsOf(group, title) }
    })
  return (
    named.find(({ isWhoCame }) => isWhoCame) ??
    named.find(({ group }) => !group.isQuiet) ??
    named[0]
  )
}

const told = (
  { stretch }: Happenings,
  course: Course,
  { now, was, says, turn }: HeldAgainst,
  { title, words, isOne }: { title: string; words: Words | null; isOne: boolean },
): VitalSaid => {
  const counts = { now, was, says, turn }
  const inTitle = isOne ? SaidOften.times : SaidOften.count
  return {
    title,
    noun: words && words[1],
    now,
    of: words === null ? title : words[now === 1 ? 0 : 1],
    says: words === null ? inTitle(title, counts, stretch) : SaidOften.many(words, counts, stretch),
    counts,
    course,
    each: stretch.each(course),
    before: stretch.before(course),
  }
}

export const VitalSaid = {
  /** The addresses of what the number counts, or none where that is no event. */
  eventsOf: (its: Happenings): readonly string[] => firstOf(its)?.group.total ?? [],

  /**
   * Who came to a site, by the visits or by a group of its makers for that. Of anything else it is
   * the first group of which something came. Steps are no number, for each of them has its own.
   * Null of a project in which nothing happened yet.
   */
  of: (its: Happenings): VitalSaid | null => {
    const first = firstOf(its)
    if (first?.isWhoCame !== true && its.visits !== null) {
      const words = ['visit', 'visits'] as const
      return told(its, its.visits, its.counted(its.visits), { title: 'Visits', words, isOne: true })
    }
    return first === undefined ? null : told(its, first.group.course, first.group, first)
  },
} as const
