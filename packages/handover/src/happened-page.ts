import { Course } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { Begins, type Awaits } from './begins.ts'
import { Broken, CameFor } from './came-for.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { ErrorsSaid, type ErrorsInAll } from './errors-came.ts'
import { FieldOfHours } from './field-of-hours.ts'
import { FirstMessage } from './first-message.ts'
import { GroupAnswer } from './group-answer.ts'
import {
  Happenings,
  type DaysOfPage,
  type ChangedBeside,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
  type Release,
} from './happenings.ts'
import { howItWent, howTheyTurned } from './how-it-went.ts'
import { MeasuredShort } from './measured-short.ts'
import { Stories, type Story } from './stories.ts'
import type { TimingTold } from './timings.ts'
import { VitalSaid } from './vital-said.ts'
import { say, type Wording } from './wording.ts'

/** So many of what happens most are named, and of what only began. */
const MOST = 8

export type HappenedPage = HappenedHead & {
  /** What an agent sees to while nothing happened, or null once something did. */
  readonly awaits: Awaits | null
  /** What the page opens with, which its first sentence tells, or null when its vital number does. */
  readonly lead: Story | null
  /** What else went wrong, by how many of them met it. */
  readonly wrong: readonly Story[]
  /** What else changed. */
  readonly also: readonly Story[]
  /** What the project is there for, in one number, or null before anything happened. */
  readonly vital: VitalSaid | null
  /** Those of all that changed beyond their usual swing, the worst first. */
  readonly changed: readonly ChangedBeside[]
  /** How long things take, or null when nobody tells. */
  readonly timings: {
    readonly first: readonly TimingTold[]
    /** The names of the others, of those with too few to tell, and of those that did not come. */
    readonly others: readonly string[]
    readonly few: readonly string[]
    readonly silent: readonly string[]
  } | null
  /** How many errors came, or null without one lately. */
  readonly errors: ErrorsInAll | null
  /** What only began, or null when nothing did. */
  readonly fresh: {
    readonly says: Wording
    /** The most frequent of them. */
    readonly events: readonly NamedCount[]
    /** How many others there are, or null when that is all. */
    readonly more: Wording | null
  } | null
  readonly groups: readonly HappenedGroup[]
  /** The same as an answer to the question of each, the busiest things in it by name. */
  readonly answers: readonly GroupAnswer[]
  /** The pages of a site by their visits, or null where none was opened. */
  readonly cameFor: CameFor | null
  /** Everything by when it came, or null once it can be held against the time before. */
  readonly hours: FieldOfHours | null
  readonly releases: readonly Release[]
  /** How what is measured there stands, or null where nothing is. */
  readonly measured: Wording | null
}

const freshIn = (
  { bySelf, isEarly, named }: Happenings,
  span: DaysOfPage,
): HappenedPage['fresh'] => {
  if (isEarly) return null
  const those = bySelf.filter(({ compared }) => compared.isNew && compared.now > 0)
  if (those.length === 0) return null
  const days = span < 30 ? 2 * span : span
  const others = those.length - MOST
  return {
    says: say`${Count.of(those.length, 'thing')} only began in these ${String(days)} days.`,
    events: those
      .map((one) => named(one.is.name, [one]))
      .toSorted(Happenings.byCount)
      .slice(0, MOST),
    more: others > 0 ? say`${Count.of(others, 'other')} came as well.` : null,
  }
}

const namesOf = (those: readonly TimingTold[]): readonly string[] => those.map(({ name }) => name)

const timingsIn = ({ timings }: Happenings): HappenedPage['timings'] => {
  const all = timings().map(({ told }) => told)
  if (all.length === 0) return null

  const known = all.filter(({ now }) => now !== null)
  return {
    first: known.slice(0, MOST),
    others: namesOf(known.slice(MOST)),
    few: namesOf(all.filter(({ now, many }) => now === null && many > 0)),
    silent: namesOf(all.filter(({ many }) => many === 0)),
  }
}

/** With fewer hours or days than these nobody knows which one is busy. */
const FEW = 6

/** What stands under the first sentence, when that is about how much there was. */
const besideVital = (its: Happenings, vital: VitalSaid): Wording => {
  if (its.stretch.span === 365) return say`What changed is told of fewer days.`
  const busiest = Stories.busiest(its.stretch, vital.each)
  if (its.isEarly) {
    const evenly = `About as many every ${its.stretch.isByHour ? 'hour' : 'day'}.`
    const when = busiest ?? say`${vital.each.length < FEW ? '' : evenly}`
    return vital.moved === 'as usual' ? say`That is about as usual. ${when}` : when
  }
  // How much there was stands right above, and that may well be more or less than before.
  const isMoved = vital.counts.turn !== null && vital.counts.turn.to !== null
  const others = Stories.of(its).filter(({ came }) => came === 'changed')
  const { says: went } = howItWent(others)
  const says = others.length === 0 && isMoved ? say`Nothing else changed more than usual.` : went
  return busiest === null ? says : say`${says} ${busiest}`
}

/** How bad it is that something went wrong: of how many, and whether anybody knows that to be usual. */
const besideLead = ({ stretch, isEarly }: Happenings, lead: Story, vital: VitalSaid): Wording => {
  if (lead.problem !== null) return say`${lead.began} ${vital.says}`
  const became = lead.became === null ? '' : `${lead.became} `
  if (lead.came === 'changed') return say`${became}${vital.says}`
  const isOfThose = vital.noun !== null && lead.name.toLowerCase().includes(vital.noun)
  const often = isOfThose ? ErrorsSaid.often(lead.counts, vital) : null
  const known = isEarly ? `Whether that is more than usual is known ${stretch.canBeCompared}. ` : ''
  return say`${became}${often === null ? '' : say`${often} `}${known}${vital.says}`
}

/** How often what the page begins with came in each time, for a number of anything else would answer another question. */
const timesOf = (its: Happenings, vital: VitalSaid, lead: Story | null): HappenedPage['times'] => {
  if (lead === null) return vital.times
  const courses =
    lead.problem === null
      ? its.bySelf.filter(({ at }) => lead.events.includes(at)).map(({ course }) => course)
      : its.erred.filter(({ number }) => number === lead.problem).map(({ came }) => came)
  return its.times(Course.together(courses))
}

/** What the numbers of the times are, and from when on what is told beside them. */
const untilOf = (
  { stretch, isEarly }: Happenings,
  vital: VitalSaid,
  lead: Story | null,
): Wording => {
  const isOfYear = stretch.span === 365
  const isOnceADay = vital.isWhoCame && vital.noun === 'visitors' && stretch.span > 1
  const parts = [
    lead === null
      ? `${vital.title} in each time${isOnceADay ? ', each of them once a day' : ''}.`
      : 'How often that was, in each time.',
    isEarly && !isOfYear && lead === null
      ? `Whether ${vital.counts.was === null ? 'that' : 'anything else'} is more than usual is known ${stretch.canBeCompared}.`
      : '',
    stretch.until,
    stretch.isYoung && !isOfYear && !isEarly
      ? `Most of it is new, for this project only began ${stretch.began}.`
      : '',
  ]
  return say`${parts.filter((part) => part !== '').join(' ')}`
}

/** What happens in a project: docs/specs/004-interface-design/pages.md, "The page of what happens". */
export const HappenedPage = {
  of: (project: string, there: HappenedThere, span: DaysOfPage, clock: Clock): HappenedPage =>
    HappenedPage.told(project, there, Happenings.of(project, there, span, clock), clock),

  /** The same of what was worked out already. */
  told: (project: string, there: HappenedThere, its: Happenings, clock: Clock): HappenedPage => {
    const { span } = its.stretch
    const { all, changed, releases, until } = its
    const groups = its.groups()
    const stories = Stories.of(its)
    const answers = groups.map(GroupAnswer.of)
    const vital = VitalSaid.of(its)
    const lead = stories.find(Stories.isNews) ?? null
    const timings = its.timings().map(({ told }) => told)
    const { errors, erred } = its
    const isYoung = its.stretch.isYoung

    const head = (): Pick<HappenedPage, 'says' | 'below' | 'times'> => {
      if (all.length === 0 || vital === null) {
        return {
          ...FirstMessage.noDoings(project, there, clock),
          times: [],
        }
      }
      const turned = howTheyTurned(timings)
      return {
        says: lead === null ? vital.says : lead.says,
        below: say`${lead === null ? besideVital(its, vital) : besideLead(its, lead, vital)}${turned}`,
        times: timesOf(its, vital, lead),
      }
    }

    return {
      project,
      awaits: all.length === 0 || vital === null ? Begins.events(project) : null,
      span,
      ends: its.stretch.ends,
      ...head(),
      until: vital === null || all.length === 0 ? until : untilOf(its, vital, lead),
      lead,
      wrong: stories.filter((one) => one !== lead && one.isWrong),
      also: stories.filter((one) => one !== lead && !one.isWrong),
      vital,
      changed,
      timings: timingsIn(its),
      errors:
        errors === null || vital === null
          ? null
          : ErrorsSaid.inAll(errors, erred, its.stretch, there.names),
      // While a project is young nearly everything is new, so that is said once, as a footnote.
      fresh: isYoung ? null : freshIn(its, span),
      groups,
      answers: answers.filter(({ isSeen }) => !isSeen),
      // Of a program that is there for something else, which page was opened is one of its questions.
      cameFor:
        vital?.isWhoCame === true
          ? CameFor.of(its, there.names, Broken.by(erred.filter(({ open }) => open !== null)))
          : null,
      hours: its.isEarly ? FieldOfHours.ofProject(answers) : null,
      releases,
      measured: there.measured && MeasuredShort.says(there.measured, clock),
    }
  },
} as const
