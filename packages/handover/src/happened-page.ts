import { Course, type SpanOfDays } from '@reflex/counting'
import type { HappenedThere } from '@reflex/ledger'
import { Count } from './count.ts'
import { capital } from './handover.ts'
import {
  Happenings,
  type Changed,
  type Doer,
  type HappenedGroup,
  type HappenedHead,
  type NamedCount,
  type Release,
  type Verdict,
} from './happenings.ts'
import { say, type Part, type Wording } from './wording.ts'

/** So many of what happens most are named, and of what only began. */
const MOST = 8

export type HappenedPage = HappenedHead & {
  readonly changed: readonly Changed[]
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
  readonly most: readonly NamedCount[]
  readonly wrong: readonly NamedCount[]
  readonly who: readonly Doer[]
  readonly releases: readonly Release[]
}

const things = (count: number): string => capital(Count.ofInWords(count, 'thing'))

const WORSE: Part = { is: 'verdict', text: 'worse', verdict: 'worse' }
const BETTER: Part = { is: 'verdict', text: 'better', verdict: 'better' }

const headline = (changed: readonly Changed[]): { says: Wording; more: string } => {
  const many = (verdict: Verdict) => changed.filter((one) => one.verdict === verdict).length
  const [worse, better, neither] = [many('worse'), many('better'), many('neither')]
  if (changed.length === 0) return { says: say`Nothing changed more than usual.`, more: '' }
  if (worse + better === 0)
    return { says: say`${things(neither)} changed more than usual.`, more: '' }

  const more =
    neither === 0
      ? ''
      : ` ${capital(Count.ofInWords(neither, 'other'))} changed, neither good nor bad.`
  if (worse === 0)
    return { says: say`${things(better)} got ${BETTER}, and nothing got worse.`, more }
  if (better === 0)
    return { says: say`${things(worse)} got ${WORSE}, and nothing got better.`, more }
  return {
    says: say`${things(worse)} got ${WORSE}, and ${Count.inWords(better)} got ${BETTER}.`,
    more,
  }
}

const freshIn = ({ all, isEarly, named }: Happenings, span: SpanOfDays): HappenedPage['fresh'] => {
  const those = all.filter(({ compared }) => compared.isNew && compared.now > 0)
  if (isEarly || those.length === 0) return null
  const days = span === 30 ? span : 2 * span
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
  of: (project: string, there: HappenedThere, span: SpanOfDays, now: number): HappenedPage => {
    const its = Happenings.of(there, span, now)
    const { all, changed, groups, releases, until } = its
    const total = Course.sum(all.map(({ course }) => course))
    const most = all
      .map((one) => ({ more: one.is.more, ...its.named(one.is.name, [one]) }))
      .filter((one) => one.now > 0)
      .toSorted(Happenings.byCount)

    const head = (): Pick<HappenedPage, 'says' | 'below' | 'times'> => {
      if (all.length === 0) {
        return {
          says: say`Nothing happened yet.`,
          below: say`No event came in the last 60 days.`,
          times: [],
        }
      }
      const times = its.times(total)
      if (its.isEarly) {
        const many = Count.of(its.counted(total).now, 'thing')
        return {
          says: say`${many} happened ${its.within}.`,
          below: say`It is too early to say what changed: ${its.canBeCompared}`,
          times,
        }
      }
      const { says, more } = headline(changed)
      return { says, below: say`${its.inThese}${more}`, times }
    }

    return {
      project,
      span,
      ...head(),
      until: say`All events together. ${until}`,
      changed,
      fresh: freshIn(its, span),
      groups,
      most: most.slice(0, MOST),
      wrong: most.filter(({ more }) => more === 'bad').slice(0, MOST),
      who: its.who(all),
      releases,
    }
  },
} as const
