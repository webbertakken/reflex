import { Change, type Course } from '@reflex/counting'
import type { ThereFor } from '@reflex/messages'
import { capital, uncapital } from './capital.ts'
import type { Counting, GroupThere, Happenings, HeldAgainst, InSpan } from './happenings.ts'
import { HowMuch, type Judged } from './how-much.ts'
import { SaidOften } from './said-often.ts'
import { VitalWords, type Words } from './vital-words.ts'
import type { Wording } from './wording.ts'

/** What a project is there for, in one number: docs/specs/006-counting/pulse.md, "The vital". */
export type VitalSaid = {
  /** As in `1,884 turns in 24 hours, 12 % more than the day before.` */
  readonly says: Wording
  readonly title: string
  /** The word for many of it, or null where its makers have none. A title is no noun. */
  readonly noun: string | null
  readonly now: number
  /** What stands behind the number: the word for one where it is one. */
  readonly of: string
  /** Whether it is worked out, for visitors are told apart by the day alone. */
  readonly isAbout: boolean
  readonly counts: HeldAgainst
  readonly more: GroupThere['more']
  /** Whether it turned for the better, or null where its makers do not say what more of it is. */
  readonly judged: Judged
  /** Whether it is more or less than it usually swings, or null where nothing stands beside it. */
  readonly moved: 'more' | 'less' | 'as usual' | null
  /** Whether it is of who came to a site, of whom more is good. */
  readonly isWhoCame: boolean
  readonly times: readonly InSpan[]
  readonly each: readonly number[]
  readonly before: readonly number[] | null
}

/** The first word of an event by its address, as `Turn` of `Turn/Failed`. */
const kindOf = (at: string): string => at.replace(/\/.*/, '')

type Told = {
  readonly title: string
  readonly words: Words | null
  /** Whether its title names one thing, and no group of several. */
  readonly isOne: boolean
  readonly isAbout?: boolean
  readonly isWhoCame: boolean
  readonly more: GroupThere['more']
}

/** What a group is called where its number is one thing alone, and what it is one of. */
const titleOf = ({ all }: Happenings, { name, means, total, counts }: GroupThere) => {
  const [counted, ...others] = counts ?? []
  const [only, ...more] = all.filter(({ at }) => total.includes(at)).map(({ is }) => is.name)
  // What nobody named is called as the one thing in it, where there is no other.
  const lone = means === null && more.length === 0 ? only : undefined
  const one = counts === null ? lone : others.length === 0 ? counted : undefined
  return { title: capital(one ?? name), isOne: one !== undefined }
}

/** Of a project whose makers count nobody: the first group that has something to say. */
const firstOf = ({ groups }: Happenings): GroupThere | undefined => {
  const named = groups().filter(({ steps }) => steps === null)
  return named.find(({ now, was }) => now > 0 || Number(was) > 0) ?? named[0]
}

const groupOf = (its: Happenings): GroupThere | undefined => {
  const { counts, people } = its
  if (typeof counts !== 'string') return its.groupNamed(counts.group) ?? firstOf(its)
  return people === null ? firstOf(its) : undefined
}

const movedOf = ({ stretch }: Counting, course: Course): VitalSaid['moved'] => {
  if (stretch.isEarly(stretch.span)) return null
  const compared = stretch.compared(course, stretch.span)
  if (compared.isNew || HowMuch.of(compared.now, compared.was) === null) return null
  if (Change.among([compared], (one) => one).length === 0) return 'as usual'
  return compared.now > compared.was ? 'more' : 'less'
}

const told = (
  counting: Counting,
  course: Course,
  { title, words, isOne, isAbout = false, isWhoCame, more }: Told,
): VitalSaid => {
  const { stretch, counted, times } = counting
  const [counts, before] = [counted(course), stretch.before(course)]
  const { now } = counts
  const inTitle = isOne ? SaidOften.times : SaidOften.count
  return {
    title,
    noun: words && words[1],
    now,
    of: words === null ? uncapital(title) : words[now === 1 ? 0 : 1],
    isAbout,
    says:
      words === null
        ? inTitle(title, counts, stretch)
        : SaidOften.many(words, counts, stretch, isAbout),
    counts,
    more,
    judged: HowMuch.judged(counts.turn?.to ?? null, more),
    moved: movedOf(counting, course),
    isWhoCame,
    times: times(course),
    each: stretch.each(course).map(Math.round),
    before: before && before.map(Math.round),
  }
}

export const VitalSaid = {
  /** The addresses of what the number counts, or none where that is no event. */
  eventsOf: (its: Happenings): readonly string[] => groupOf(its)?.total ?? [],

  /** What it is held against how much of something went wrong, of which so many came. */
  thereFor: (its: Happenings, count: number | null): ThereFor => ({
    count,
    kinds: new Set(VitalSaid.eventsOf(its).map(kindOf)),
  }),

  kindOf,

  /**
   * Who came to a site, or the group that its makers count, exactly as the first page has it.
   * Null of a project in which nothing happened yet.
   */
  of: (its: Happenings): VitalSaid | null => {
    const group = groupOf(its)
    if (group !== undefined) {
      const { title, isOne } = titleOf(its, group)
      const words = VitalWords.ofGroup(group.called, title)
      const ofPeople = VitalWords.ofGroup(null, title)
      return told(its, group.course, {
        title: ofPeople === null ? title : capital(ofPeople[1]),
        words,
        isOne,
        isWhoCame: ofPeople !== null,
        more: group.more,
      })
    }
    if (its.people === null) return null
    const { counts, course, counting } = its.people
    return told(counting, course, {
      title: capital(counts),
      words: VitalWords.who[counts],
      isOne: true,
      isAbout: counts === 'visitors' && counting.stretch.isByHour,
      isWhoCame: true,
      more: null,
    })
  },
} as const
