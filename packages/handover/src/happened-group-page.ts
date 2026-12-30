import type { HappenedThere } from '@reflex/ledger'
import { Answered } from './answered.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { nounOf } from './group-answer.ts'
import { capital } from './handover.ts'
import {
  Happenings,
  type DaysOfPage,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
  type Release,
} from './happenings.ts'
import { NamesShown } from './names-shown.ts'
import { SaidOften } from './said-often.ts'
import { Share } from './share.ts'
import type { Stretch } from './stretch.ts'
import { takenOf, throughOf } from './through.ts'
import { say, Wording } from './wording.ts'

/** So many names of a group have a row of their own, and so many are named that did not come. */
const MOST = 40
const MOST_SILENT = 12

/** Something in a group, and how much of its number that is, as in `98 %`, or null where it is no part of it. */
export type InGroup = NamedCount & { readonly share: string | null }

/** One of the steps of a group, and how many came so far. */
export type StepTold = NamedCount & {
  /** Which share of those of the first step came here, of 1. */
  readonly ofFirst: number
  /** As in `82 of 100 went on`, or null of the first step, and after one to which few came. */
  readonly wentOn: string | null
}

/** With fewer than these a share would say more than anybody knows. */
const ENOUGH = 20

/** Each step is counted by itself, so more can come to one than to the step before it. */
const wentOnFrom = (before: number, now: number): string | null => {
  if (now > before && before > 0) return 'more came here'
  return before < ENOUGH ? null : `${Math.round((100 * now) / before)} of 100 went on`
}

const stepsIn = (steps: readonly NamedCount[]): readonly StepTold[] => {
  const taken = takenOf(steps, ({ now }) => now)
  return steps.map((step) => {
    const [first = step] = steps
    const nth = taken.indexOf(step)
    return {
      ...step,
      ofFirst: first.now === 0 ? 0 : Math.min(1, step.now / first.now),
      // To hold a step against one that was counted later says nothing of either.
      wentOn: nth < 0 ? 'counted later' : wentOnFrom(taken[nth - 1]?.now ?? 0, step.now),
    }
  })
}

/** What happened in one group: docs/specs/004-interface-design/pages.md, "The page of a group". */
export type HappenedGroupPage = HappenedHead & {
  /** Null of what never came. */
  readonly answer: Answered | null
  readonly group: HappenedGroup
  /** Those of its names with a row: a few as their makers wrote them, and of many what changed and then what came most. */
  readonly holds: readonly InGroup[]
  /** What stands above those: whether its number counts them, or they came beside it. */
  readonly title: string
  /** Its names as steps, each of which follows on the one before it, or null of any other group. */
  readonly steps: readonly StepTold[] | null
  /** What the others came to, or null when there are none. */
  readonly more: Wording | null
  readonly silent: Wording | null
  readonly releases: readonly Release[]
}

/** Steps stand there one and all, so none of them is named again. */
const silentIn = ({ silent, steps }: HappenedGroup): Wording | null => {
  if (silent.length === 0 || steps !== null) return null
  const left = silent.length - MOST_SILENT
  const more = left > 0 ? `, and ${Count.of(left, 'other')}` : ''
  return say`Not in these days: ${silent.slice(0, MOST_SILENT).join(', ')}${more}.`
}

/** As in `One of its three things changed.`, or null where none did. */
const changedIn = ({ changed, events }: HappenedGroup): string | null => {
  const [many, all] = [changed.length, events.length]
  if (many === 0) return null
  if (all === 1) return 'It changed more than usual.'
  const things = Count.ofInWords(all, 'thing')
  return all === many
    ? `${all === 2 ? 'Both' : `All ${Count.inWords(all)}`} things in it changed.`
    : `${capital(Count.inWords(many))} of its ${things} changed.`
}

const headline = (
  { name, events, steps, called, ...counts }: HappenedGroup,
  when: Pick<Stretch, 'within' | 'than'>,
): Wording => {
  if (events.length === 0) return say`${capital(name)}: nothing came in the last year.`
  if (steps !== null) {
    const through = throughOf(steps.map((step) => step.now))
    return say`${capital(name)}: ${through} ${when.within}.`
  }
  return SaidOften.count(capital(name), counts, when, nounOf(called, counts.now))
}

const answerOf = (
  { name, events, steps, called, ...counts }: HappenedGroup,
  when: Pick<Stretch, 'within' | 'than'>,
): Answered | null => {
  if (events.length === 0) return null
  const number =
    steps === null ? Count.inDigits(counts.now) : throughOf(steps.map((step) => step.now))
  const noun = steps === null ? nounOf(called, counts.now) : null
  return Answered.of(capital(name), counts, when, { number, noun })
}

export const HappenedGroupPage = {
  /** Null for what is the name of no group. */
  of: (
    project: string,
    there: HappenedThere,
    name: string,
    span: DaysOfPage,
    clock: Clock,
  ): HappenedGroupPage | null => {
    const its = Happenings.of(project, there, span, clock)
    const group = its.groupNamed(name)
    if (group === undefined) return null

    // A name that is the number itself does not stand among what that is made of.
    const isNumber = ({ name: called, at }: NamedCount): boolean =>
      group.counts?.length === 1 &&
      at === null &&
      group.holds.length > 1 &&
      called === group.counts[0]
    const holding = { ...group, holds: group.holds.filter((one) => !isNumber(one)) }
    const shown = NamesShown.of(holding, MOST)
    const isWhole = group.counted.reduce((sum, one) => sum + one.now, 0) === group.now
    const holds = shown.map((one): InGroup => {
      const isPart =
        isWhole && group.counted.length > 1 && group.now >= ENOUGH && group.counted.includes(one)
      return { ...one, share: isPart ? Share.says(one.now / group.now) : null }
    })
    const rest = holding.holds.filter((one) => !shown.includes(one))
    const left = rest.reduce((sum, one) => sum + one.now, 0)
    // Where the number has a word of its own, that says what it counts.
    const counts =
      group.called === null && group.counts && Wording.text(NamesShown.counted(group.counts))
    const said = [group.means, changedIn(group), counts, group.byFew]
    const about = said.filter(Boolean).join(' ')
    return {
      project,
      span,
      ends: its.stretch.ends,
      says: headline(group, its.stretch),
      answer: answerOf(group, its.stretch),
      below: say`${about}`,
      until: say`This group alone. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: its.times(group.course),
      group,
      holds,
      title:
        group.counts !== null && !holds.some(({ name: one }) => group.counts?.includes(one))
          ? 'What came beside it'
          : 'What is in it',
      steps: group.steps && stepsIn(group.steps),
      more:
        rest.length === 0 || group.steps !== null
          ? null
          : say`${Count.of(rest.length, 'other')} had ${Count.inDigits(left)} together.`,
      silent: silentIn(group),
      releases: its.releases,
    }
  },
} as const
