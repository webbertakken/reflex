import { Course } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import type { ErrorsCame } from './errors-came.ts'
import { Handover } from './handover.ts'
import {
  Happenings,
  type DaysOfPage,
  type Changed,
  type Doer,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
} from './happenings.ts'
import { howItWent } from './how-it-went.ts'
import { say, type Part, type Wording } from './wording.ts'

/** So many of what goes wrong most are named. */
const MOST = 8

/** So many projects are named in a sentence, and more are counted. */
const NAMED = 3

/** What happens in a project, or null of one that did not answer. */
export type HappenedIn = { readonly project: string; readonly there: HappenedThere | null }

export type HappenedEverywherePage = Omit<HappenedHead, 'project'> & {
  readonly project: null
  /** One for each project that did not answer. */
  readonly silent: readonly Wording[]
  /** How often everything together came in each of the last hours, days or weeks. */
  readonly each: readonly number[]
  readonly changed: readonly Changed[]
  /** Every project, as a group of one project is told. */
  readonly groups: readonly HappenedGroup[]
  readonly errors: ErrorsCame | null
  readonly wrong: readonly NamedCount[]
  readonly who: readonly Doer[]
}

type One = {
  readonly project: string
  readonly its: Happenings
  readonly total: Course
  readonly began: number
}

/** As in `ferry and tram`, or how many when nobody would read them all. */
const namesOf = (all: readonly One[]): Wording => {
  const [last, ...others] = all
    .map(({ project }): Part => ({ is: 'name', text: project }))
    .toReversed()
  if (last === undefined || all.length > NAMED) return say`${Count.of(all.length, 'project')}`
  return others.reduce<Wording>(
    (behind, name, nth) => (nth === 0 ? say`${name} and ${behind}` : say`${name}, ${behind}`),
    [last],
  )
}

const rowOf = ({ project, its, total }: One): HappenedGroup => {
  const often = its.counted(total)
  return {
    name: project,
    means: Count.of(its.bySelf.length, 'event'),
    events: [],
    total: [],
    ...often,
    isQuiet: Happenings.isQuiet(often),
    counts: null,
    holds: its.bySelf.map((one) => its.named(one.is.name, [one])),
    called: null,
    counted: [],
    silent: [],
    changed: its.changed.map(({ verdict }) => verdict),
    each: its.stretch.each(total),
    steps: null,
  }
}

/** What stands under the first sentence of those that can be compared, and of the others. */
const belowOf = (opening: Wording, compared: readonly One[], early: readonly One[]): Wording => {
  const worse = compared.filter(({ its }) => its.changed.some(({ verdict }) => verdict === 'worse'))
  const quiet = compared.filter(({ its }) => its.changed.length === 0)
  const isAllQuiet = quiet.length === compared.length
  return [
    ...opening,
    ...(worse.length === 0 ? [] : say` What got worse is at ${namesOf(worse)}.`),
    ...(isAllQuiet || quiet.length === 0
      ? []
      : say` At ${namesOf(quiet)} nothing changed more than usual.`),
    ...(early.length === 0 ? [] : say` It is too early to say for ${namesOf(early)}.`),
  ]
}

const headOf = (
  all: readonly One[],
  changed: readonly Changed[],
  span: DaysOfPage,
): Pick<HappenedEverywherePage, 'says' | 'below'> => {
  const [oldest] = all.toSorted((one, other) => one.began - other.began)
  if (oldest === undefined) {
    return {
      says: say`Nothing happened yet.`,
      below: say`No event came in the last year.`,
    }
  }
  const early = all.filter(({ its }) => its.isEarly)
  const compared = all.filter(({ its }) => !its.isEarly)
  if (compared.length === 0) {
    const many = Count.of(
      all.reduce((sum, { its, total }) => sum + its.counted(total).now, 0),
      'thing',
    )
    const name: Part = { is: 'name', text: oldest.project }
    return {
      says: say`${many} happened ${oldest.its.within}.`,
      below:
        span === 365
          ? say`Their lines go by the week. What changed is told of fewer days.`
          : say`It is too early to say what changed. ${name} ${oldest.its.stretch.canBeCompared}.`,
    }
  }
  const { says, more } = howItWent(changed)
  return { says, below: belowOf(say`${oldest.its.inThese}${more}`, compared, early) }
}

/** What happens in all projects: docs/specs/004-interface-design/pages.md, "What happens in all projects". */
export const HappenedEverywherePage = {
  of: (answers: readonly HappenedIn[], span: DaysOfPage, clock: Clock): HappenedEverywherePage => {
    const all = answers.flatMap(({ project, there }): readonly One[] => {
      if (there === null || there.began === null || there.daily.length === 0) return []
      const its = Happenings.of(project, there, span, clock)
      const total = Course.sum(its.bySelf.map(({ course }) => course))
      return [{ project, its, total, began: there.began }]
    })
    const together = Happenings.of(
      '',
      {
        daily: all.flatMap(({ its }) => its.bySelf),
        names: { names: [], groups: [] },
        began: all.length === 0 ? null : Math.min(...all.map(({ began }) => began)),
        versions: [],
        problems: [],
        errors: Course.sum(
          answers.flatMap(({ there }) => (there ? [{ ...there.errors, year: [] }] : [])),
        ),
        measured: null,
      },
      span,
      clock,
      all.length === 0 ? null : Math.max(...all.map(({ began }) => began)),
    )
    const changed = Happenings.inOrder(
      all.flatMap(({ its }) => its.changed).toSorted((one, other) => other.swings - one.swings),
    )

    const total = Course.sum(all.map((one) => one.total))

    return {
      project: null,
      span,
      ends: together.stretch.ends,
      ...headOf(all, changed, span),
      until: say`All projects together. ${together.until}`,
      times: all.length === 0 ? [] : together.times(total),
      silent: answers
        .filter(({ there }) => there === null)
        .map(({ project }) => Handover.silent(project)),
      each: together.stretch.each(total),
      changed,
      groups: all.map(rowOf).toSorted(Happenings.byCount),
      errors: together.errors,
      wrong: all
        .flatMap(({ its }) =>
          its.bySelf
            .filter(({ is }) => is.more === 'bad')
            .map((one) => its.named(one.is.name, [one])),
        )
        .filter((one) => one.now > 0)
        .toSorted(Happenings.byCount)
        .slice(0, MOST),
      who: together.who(together.all),
    }
  },
} as const
