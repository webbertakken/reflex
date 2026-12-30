import type { ProblemInNews } from '@reflex/ledger'
import { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Quiet } from './quiet.ts'
import type { Stage, Stages } from './stages.ts'
import { State } from './state.ts'
import { say, type Wording } from './wording.ts'

const HOUR = 3_600_000

type Versions = ProblemInNews['versions']

const lastWith = (versions: Versions): number => versions.findLastIndex(({ errors }) => errors > 0)

const lastError = (problem: ProblemInNews, clock: Clock): Stage => {
  const { versions, rate } = problem
  const [until, its] = [Quiet.since(problem, clock.now), versions[lastWith(versions)]]
  return {
    name: 'The last error',
    is: 'done',
    at:
      rate.silentFor < HOUR
        ? 'within the last hour'
        : `${clock.moment(until - HOUR)} to ${clock.time(until)}`,
    says: its ? say`In the version that came out ${clock.moment(its.version.cameOut)}.` : say``,
  }
}

/** Whether a change of the code can have done it, where no version is known to be without it. */
const mayBeOf = (versions: Versions): string => {
  const newer = versions.length - 1 - lastWith(versions)
  if (newer === 0) return 'No newer version came out, so no change of the code did it.'
  return `${Count.of(newer, 'newer version')} came out since, and ran too little to say whether that did it.`
}

/** Where somebody sees what changed from the last version with an error to the first without one. */
const changesIn = (
  versions: Versions,
  first: string,
  changesAt: string | undefined,
): Pick<Stage, 'leads'> => {
  const last = versions[lastWith(versions)]?.version.name
  if (changesAt === undefined || last === undefined) return {}
  const to = changesAt
    .replaceAll('{from}', () => encodeURIComponent(last))
    .replaceAll('{to}', () => encodeURIComponent(first))
  return { leads: { says: 'See what changed by then', to } }
}

const goneIn = (problem: ProblemInNews, clock: Clock, changesAt?: string): Stage | null => {
  const { versions } = problem
  const stop = State.stopped(problem)
  if (stop === null) return null
  if (stop.is === 'silent') {
    const says = say`None came for ${Clock.span(stop.for)}, which is longer than chance explains. ${mayBeOf(versions)}`
    return { name: 'Quiet', is: 'done', at: null, says }
  }

  const later = versions.length - 1 - versions.findIndex(({ version }) => version === stop.since)
  const after =
    later === 0 ? '' : `, or in the ${later === 1 ? 'one' : Count.inDigits(later)} after it`
  const says = say`No error came in the version of that moment${after}. Something that changed by then may have mended it.`
  return {
    name: 'Gone',
    is: 'done',
    at: clock.moment(stop.since.cameOut),
    says,
    ...changesIn(versions, stop.since.name, changesAt),
  }
}

const nobodyRepaired = ({ standing }: ProblemInNews): Stage => {
  const says: Wording =
    standing.state === 'back'
      ? say`The last repair did not hold, and nobody told Reflex of another one.`
      : say`Nobody told Reflex of a repair.`
  return { name: 'Not repaired', is: 'ahead', at: null, says }
}

export const HowItStopped = {
  /**
   * What is known of errors that stopped without a repair, or null of all others:
   * docs/specs/004-interface-design/parts.md, "How it stopped".
   */
  of: (problem: ProblemInNews, clock: Clock, changesAt?: string): Stages | null => {
    const gone = goneIn(problem, clock, changesAt)
    return gone === null
      ? null
      : {
          name: 'How it stopped',
          all: [lastError(problem, clock), gone, nobodyRepaired(problem)],
        }
  },
} as const
