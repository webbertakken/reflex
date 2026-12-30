import type { HappenedThere } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import {
  Happenings,
  type DaysOfPage,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
  type Release,
} from './happenings.ts'
import { NamesShown } from './names-shown.ts'
import { say, Wording } from './wording.ts'

/** So many names of a group have a row of their own, and so many are named that did not come. */
const MOST = 40
const MOST_SILENT = 12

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

const stepsIn = (steps: readonly NamedCount[]): readonly StepTold[] =>
  steps.map((step, nth) => {
    const [first = step] = steps
    const before = steps[nth - 1]?.now ?? 0
    return {
      ...step,
      ofFirst: first.now === 0 ? 0 : Math.min(1, step.now / first.now),
      wentOn: wentOnFrom(before, step.now),
    }
  })

/** What happened in one group: docs/specs/004-interface-design/pages.md, "The page of a group". */
export type HappenedGroupPage = HappenedHead & {
  readonly group: HappenedGroup
  /** Those of its names with a row: a few as their makers wrote them, and of many what changed and then what came most. */
  readonly holds: HappenedGroup['holds']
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

const headline = ({ name, changed, events }: HappenedGroup): Wording => {
  const [many, all] = [changed.length, events.length]
  if (all === 0) return say`${name}: nothing came in the last year.`
  if (many === 0) return say`${name}: nothing changed more than usual.`
  const whole = { 1: 'it', 2: 'both' }[all] ?? `all ${Count.inWords(all)}`
  return all === many
    ? say`${name}: ${whole} changed.`
    : say`${name}: ${Count.inWords(many)} of ${Count.inWords(all)} changed.`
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

    const holds = NamesShown.of(group, MOST)
    const rest = group.holds.filter((one) => !holds.includes(one))
    const left = rest.reduce((sum, one) => sum + one.now, 0)
    const counts = group.counts && Wording.text(NamesShown.counted(group.counts))
    const said = [group.means, counts]
    const about = said.filter((part) => part !== null).join(' ')
    return {
      project,
      span,
      ends: its.stretch.ends,
      says: its.isEarly
        ? say`${name}: ${Count.of(group.now, 'time')} ${its.within}.`
        : headline(group),
      below: say`${about === '' ? 'All of its events together.' : about}`,
      until: say`This group alone. ${its.isEarly ? say`${its.canBeCompared} ` : ''}${its.until}`,
      times: its.times(group.course),
      group,
      holds,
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
