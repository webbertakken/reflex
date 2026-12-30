import type { HappenedThere } from '@reflex/ledger'
import { Begins, type Awaits } from './begins.ts'
import { Broken, CameFor } from './came-for.ts'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { ErrorsSaid, type ErrorsCame, type ErrorsOf } from './errors-came.ts'
import { FieldOfHours } from './field-of-hours.ts'
import { GroupAnswer } from './group-answer.ts'
import {
  Happenings,
  type DaysOfPage,
  type Changed,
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
  /** What else there is to tell, the worst first. */
  readonly also: readonly Story[]
  /** What the project is there for, in one number, or null before anything happened. */
  readonly vital: VitalSaid | null
  /** Those of all that changed beyond their usual swing, the worst first. */
  readonly changed: readonly Changed[]
  /** How long things take, or null when nobody tells. */
  readonly timings: {
    readonly first: readonly TimingTold[]
    /** The names of the others, of those with too few to tell, and of those that did not come. */
    readonly others: readonly string[]
    readonly few: readonly string[]
    readonly silent: readonly string[]
  } | null
  /** How many errors came, or null without one lately. */
  readonly errors:
    | (ErrorsCame & {
        readonly said: Wording
        readonly often: Wording | null
        /** What went wrong and where, the most of it first. */
        readonly problems: readonly ErrorsOf[]
      })
    | null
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
  /** Whether its makers named the groups. Otherwise each stands for a word of the events. */
  readonly isAsked: boolean
  /** What else its makers call bad, by how often it came. */
  readonly wrong: readonly NamedCount[]
  readonly releases: readonly Release[]
  /** How what is measured there stands, or null where nothing is. */
  readonly measured: Wording | null
}

const freshIn = (
  { bySelf, isEarly, named }: Happenings,
  span: DaysOfPage,
): HappenedPage['fresh'] => {
  const those = bySelf.filter(({ compared }) => compared.isNew && compared.now > 0)
  if (isEarly || those.length === 0) return null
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
  const all = timings.map(({ told }) => told)
  if (all.length === 0) return null

  const known = all.filter(({ now }) => now !== null)
  return {
    first: known.slice(0, MOST),
    others: namesOf(known.slice(MOST)),
    few: namesOf(all.filter(({ now, many }) => now === null && many > 0)),
    silent: namesOf(all.filter(({ many }) => many === 0)),
  }
}

/** What anybody would want to know first: what got worse or better, or went wrong. */
const isNews = ({ came, verdict }: Story): boolean =>
  verdict !== 'neither' && (came === 'changed' || came === 'went wrong')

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
  const { says: went } = howItWent(its.changed)
  // How much there was stands right above, and that may well be more or less than before.
  const isMoved = vital.counts.turn !== null && vital.counts.turn.to !== null
  const says =
    its.changed.length === 0 && isMoved ? say`Nothing else changed more than usual.` : went
  return busiest === null ? says : say`${says} ${busiest}`
}

/** How bad it is that something went wrong: of how many, and whether anybody knows that to be usual. */
const besideLead = ({ stretch }: Happenings, lead: Story, vital: VitalSaid): Wording => {
  const became = lead.became === null ? '' : `${lead.became} `
  if (lead.came === 'changed') return say`${became}${vital.says}`
  const isOfThose = vital.noun !== null && lead.name.toLowerCase().includes(vital.noun)
  const often = isOfThose ? ErrorsSaid.often(lead.counts, vital) : null
  const known = `Whether that is more than usual is known ${stretch.canBeCompared}.`
  return say`${became}${often === null ? '' : say`${often} `}${known} ${vital.says}`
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
    `${vital.title} in each time${isOnceADay ? ', each of them once a day' : ''}.`,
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
    const { all, changed, groups, releases, until } = its
    const stories = Stories.of(its)
    const answers = groups.map(GroupAnswer.of)
    const vital = VitalSaid.of(its)
    const [first] = stories
    const lead = first !== undefined && isNews(first) ? first : null
    const timings = its.timings.map(({ told }) => told)
    const wrong = its.bySelf
      .filter(({ is }) => is.more === 'bad')
      .map((one) => its.named(one.is.name, [one]))
      .filter((one) => one.now > 0)
      .toSorted(Happenings.byCount)
    const { errors, erred } = its
    const isYoung = its.stretch.isYoung

    const head = (): Pick<HappenedPage, 'says' | 'below' | 'times'> => {
      if (all.length === 0 || vital === null) {
        return {
          says: say`Nothing happened in ${{ is: 'name', text: project }} yet.`,
          below: say`What people do in it stands here by the day, from its first event on.`,
          times: [],
        }
      }
      const turned = howTheyTurned(timings)
      return {
        says: lead === null ? vital.says : lead.says,
        below: say`${lead === null ? besideVital(its, vital) : besideLead(its, lead, vital)}${turned}`,
        times: vital.times,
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
      also: stories.filter((one) => one !== lead),
      vital,
      changed,
      timings: timingsIn(its),
      errors:
        errors === null || vital === null
          ? null
          : {
              ...errors,
              said: ErrorsSaid.many(errors, its.stretch),
              often: ErrorsSaid.often(errors, vital),
              problems: ErrorsSaid.problems(erred, there.names),
            },
      // While a project is young nearly everything is new, so that is said once, as a footnote.
      fresh: isYoung ? null : freshIn(its, span),
      groups,
      answers: answers.filter(({ isSeen }) => !isSeen),
      // Of a program that is there for something else, which page was opened is one of its questions.
      cameFor:
        vital?.isWhoCame === true
          ? CameFor.of(its, there.names, Broken.by(erred.filter(({ isMended }) => !isMended)))
          : null,
      hours: its.isEarly ? FieldOfHours.ofProject(answers) : null,
      isAsked: there.names.groups.length > 0,
      wrong: wrong
        .filter(({ at }) => !stories.some(({ events }) => events.includes(String(at))))
        .slice(0, MOST),
      releases,
      measured: there.measured && MeasuredShort.says(there.measured, clock),
    }
  },
} as const
