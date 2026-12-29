import { Course } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { Count } from './count.ts'
import {
  Happenings,
  type DaysOfPage,
  type ErrorsBeside,
  type Changed,
  type Doer,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
  type Release,
} from './happenings.ts'
import { howItWent, howTheyTurned } from './how-it-went.ts'
import type { TimingTold } from './timings.ts'
import { say, type Wording } from './wording.ts'

/** So many of what happens most are named, and of what only began. */
const MOST = 8

export type HappenedPage = HappenedHead & {
  /** How often everything together came on each of the last days. */
  readonly days: readonly number[]
  readonly changed: readonly Changed[]
  /** How long things take, or null when nobody tells. */
  readonly timings: {
    readonly first: readonly TimingTold[]
    /** The names of the others. */
    readonly others: readonly string[]
  } | null
  /** How much persons did and how many errors came, or null without an error lately. */
  readonly beside: ErrorsBeside | null
  /** What only began, or null when nothing did. */
  readonly fresh: {
    readonly says: Wording
    /** The most frequent of them. */
    readonly events: readonly NamedCount[]
    /** How many others there are, or null when that is all. */
    readonly more: Wording | null
  } | null
  readonly groups: readonly HappenedGroup[]
  /** What came most of all, and of that which is bad. */
  readonly most: readonly (NamedCount & { readonly at: string })[]
  readonly wrong: readonly NamedCount[]
  readonly who: readonly Doer[]
  readonly releases: readonly Release[]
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
    says: say`${Count.of(those.length, 'event')} only began in these ${String(days)} days.`,
    events: those
      .map((one) => named(one.is.name, [one]))
      .toSorted(Happenings.byCount)
      .slice(0, MOST),
    more: others > 0 ? say`${Count.of(others, 'other')} came as well.` : null,
  }
}

/** What happens in a project: docs/specs/004-interface-design/pages.md, "The page of what happens". */
export const HappenedPage = {
  of: (project: string, there: HappenedThere, span: DaysOfPage, now: number): HappenedPage => {
    const its = Happenings.of(project, there, span, now)
    const { all, changed, groups, releases, until } = its
    const total = Course.sum(all.map(({ course }) => course))
    const timings = its.timings.map(({ told }) => told)
    const most = its.bySelf
      .map((one) => ({ more: one.is.more, ...its.named(one.is.name, [one]), at: one.at }))
      .filter((one) => one.now > 0)
      .toSorted(Happenings.byCount)

    const head = (): Pick<HappenedPage, 'says' | 'below' | 'times'> => {
      if (all.length === 0) {
        return {
          says: say`Nothing happened yet.`,
          below: say`No event came in the last year.`,
          times: [],
        }
      }
      const times = its.times(total)
      if (its.isEarly) {
        const many = Count.of(its.counted(total).now, 'thing')
        return {
          says: say`${many} happened ${its.within}.`,
          below:
            span === 365
              ? say`Its lines go by the week. What changed is told of fewer days.`
              : say`It is too early to say what changed: ${its.canBeCompared}`,
          times,
        }
      }
      const { says, more } = howItWent(changed)
      return { says, below: say`${its.inThese}${more}${howTheyTurned(timings)}`, times }
    }

    return {
      project,
      span,
      ...head(),
      until: say`All events together. ${until}`,
      days: its.line(total),
      changed,
      timings:
        timings.length === 0
          ? null
          : {
              first: timings.slice(0, MOST),
              others: timings.slice(MOST).map(({ name }) => name),
            },
      beside: its.besideErrors,
      fresh: freshIn(its, span),
      groups,
      most: most.slice(0, MOST),
      wrong: most.filter(({ more }) => more === 'bad').slice(0, MOST),
      who: its.who(all),
      releases,
    }
  },
} as const
