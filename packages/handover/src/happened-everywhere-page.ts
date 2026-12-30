import type { HappenedThere } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { FieldOfHours } from './field-of-hours.ts'
import { Handover } from './handover.ts'
import { HappenedPage } from './happened-page.ts'
import {
  Happenings,
  SPANS,
  type ChangedBeside,
  type DaysOfPage,
  type HappenedGroup,
  type HappenedHead,
  type InSpan,
} from './happenings.ts'
import type { Story } from './stories.ts'
import type { VitalSaid } from './vital-said.ts'
import { say, type Part, type Wording } from './wording.ts'

/** So many projects are named in a sentence, and more are counted. */
const NAMED = 3

/** What happens in a project, or null of one that did not answer. */
export type HappenedIn = { readonly project: string; readonly there: HappenedThere | null }

/** What there is to tell of one project among others. */
export type HappenedAt = Pick<
  HappenedPage,
  'project' | 'lead' | 'wrong' | 'also' | 'errors' | 'answers'
> & {
  readonly vital: VitalSaid
  /** What stands there when it has no story: how much there was, and when it was busiest. */
  readonly calm: Wording
}

export type HappenedEverywherePage = Omit<HappenedHead, 'project' | 'times'> & {
  readonly project: null
  /** The times that it can be about. No number stands beside them, for a sum of turns and visits says nothing. */
  readonly times: readonly Pick<InSpan, 'span' | 'name'>[]
  /** One for each project that did not answer. */
  readonly silent: readonly Wording[]
  /** Those of which anything ever came: what went wrong first, then what else stands out, then the calm ones. */
  readonly projects: readonly HappenedAt[]
  /** Over how many hours, days or weeks they stand, which is as many as the oldest of them has. */
  readonly places: number
  /** Everything by when it came, or null once most of them can be held against the time before. */
  readonly hours: FieldOfHours | null
  readonly changed: readonly ChangedBeside[]
  /** Every project, as a group of one project is told. */
  readonly groups: readonly HappenedGroup[]
}

type One = {
  readonly its: Happenings
  readonly at: HappenedAt
  readonly began: number
}

const nameOf = ({ at }: One): Part => ({ is: 'name', text: at.project })

/** As in `ferry and tram`, or how many when nobody would read them all. */
const namesOf = (all: readonly One[]): Wording => {
  const [last, ...others] = all.map(nameOf).toReversed()
  if (last === undefined || all.length > NAMED)
    return say`${Count.ofInWords(all.length, 'project')}`
  return others.reduce<Wording>(
    (behind, name, nth) => (nth === 0 ? say`${name} and ${behind}` : say`${name}, ${behind}`),
    [last],
  )
}

/** What somebody has to look at first, by the story that a project opens with. */
const RANKS = ['worse', 'stands out', 'better', 'calm'] as const

const rankOf = ({ at: { lead, wrong, also } }: One): (typeof RANKS)[number] => {
  if (lead !== null) return lead.verdict === 'worse' ? 'worse' : 'better'
  return wrong.length + also.length > 0 ? 'stands out' : 'calm'
}

const groupOf = ({ its, at }: One): HappenedGroup => {
  const often = at.vital.counts
  return {
    name: at.project,
    means: null,
    called: null,
    byFew: null,
    more: at.vital.more,
    isSeen: false,
    events: [],
    ...often,
    isQuiet: Happenings.isQuiet(often),
    counts: null,
    holds: its.bySelf.map((one) => its.named(one.is.name, [one])),
    counted: [],
    total: [],
    silent: [],
    changed: its.changed.map(({ verdict }) => verdict),
    each: at.vital.each,
    steps: null,
  }
}

/** At which projects something is going on, which is all that somebody with several asks first. */
const headline = (all: readonly One[]): Wording => {
  const those = (rank: (typeof RANKS)[number]) => all.filter((one) => rankOf(one) === rank)
  const [worse, out, better] = [those('worse'), those('stands out'), those('better')]
  if (worse.length > 0) return say`Something went wrong at ${namesOf(worse)}.`
  if (out.length > 0) return say`Something stands out at ${namesOf(out)}.`
  if (better.length > 0) return say`Something got better at ${namesOf(better)}.`
  return say`Nothing stands out anywhere.`
}

/** What else the first sentence would say if it had the room. */
const belowOf = (all: readonly One[], span: DaysOfPage): Wording => {
  if (span === 365) return say`What changed is told of fewer days.`
  const calm = all.filter((one) => rankOf(one) === 'calm')
  if (calm.length === all.length && all.every(({ its }) => its.isEarly))
    return say`It is too early to know what is usual.`
  if (calm.length === all.length)
    return say`${all.length === 1 ? 'It was' : 'Each of them was'} about as on other days.`
  return calm.length === 0
    ? say`Each of them has something to tell.`
    : say`Nothing stands out at ${namesOf(calm)}.`
}

/** Those of which nobody knows yet what is usual, as a footnote. */
const youngOf = (all: readonly One[], span: DaysOfPage): Wording => {
  const young = span === 365 ? [] : all.filter(({ its }) => its.isEarly)
  if (young.length === 0) return say``
  return say` What is usual at ${namesOf(young)} is not known yet.`
}

const byStory = (one: Story | null, other: Story | null): number =>
  (other?.swings ?? 0) - (one?.swings ?? 0)

/** What happens in all projects: docs/specs/004-interface-design/pages.md, "What happens in all projects". */
export const HappenedEverywherePage = {
  of: (answers: readonly HappenedIn[], span: DaysOfPage, clock: Clock): HappenedEverywherePage => {
    const those = answers.flatMap(({ project, there }): readonly One[] => {
      if (there === null || there.began === null) return []
      const its = Happenings.of(project, there, span, clock)
      const told = HappenedPage.told(project, there, its, clock)
      const { lead, wrong, also, errors, vital, below } = told
      if (vital === null) return []
      return [
        {
          its,
          at: { project, lead, wrong, also, errors, answers: told.answers, vital, calm: below },
          began: there.began,
        },
      ]
    })
    const all = those.toSorted(
      (one, other) =>
        RANKS.indexOf(rankOf(one)) - RANKS.indexOf(rankOf(other)) ||
        byStory(one.at.lead, other.at.lead),
    )
    const compared = all.filter(({ its }) => !its.isEarly).length
    const [oldest] = all.toSorted((one, other) => one.began - other.began)
    const silent = answers
      .filter(({ there }) => there === null)
      .map(({ project }) => Handover.silent(project))
    if (oldest === undefined) {
      return {
        project: null,
        span,
        ends: ['', ''],
        says: say`No project has told yet what people do in it.`,
        below: say`The first message that does shows here at once.`,
        until: say``,
        times: [],
        silent,
        projects: [],
        places: 0,
        hours: null,
        changed: [],
        groups: [],
      }
    }

    return {
      project: null,
      span,
      ends: oldest.its.stretch.ends,
      says: headline(all),
      below: belowOf(all, span),
      until: say`${oldest.its.until}${youngOf(all, span)}`,
      // Each project began on a day of its own, so none of them stands in the name of a time.
      times: SPANS.slice(0, oldest.its.spans.length).map(([days, name]) => ({ span: days, name })),
      silent,
      projects: all.map(({ at }) => at),
      places: oldest.at.vital.each.length,
      hours: compared * 2 <= all.length ? FieldOfHours.ofAll(all.map(({ at }) => at)) : null,
      changed: Happenings.inOrder(
        all.flatMap(({ its }) => its.changed).toSorted((one, other) => other.swings - one.swings),
      ),
      groups: all.map(groupOf),
    }
  },
} as const
