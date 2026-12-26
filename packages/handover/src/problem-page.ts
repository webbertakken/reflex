import type { ProblemWhole } from '@reflex/ledger'
import type { InVersion } from '@reflex/problems'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { Story, type Done } from './story.ts'
import { Thing } from './thing.ts'
import { say, type Wording } from './wording.ts'

const HOUR = 3_600_000

/** So many of the versions that spoke since the first error stand on the page. */
const MOST_VERSIONS = 12

/** So many of the pages of a site on which its errors came stand there. */
const MOST_PAGES = 10

const PLACES = {
  machine: 'on a machine',
  browser: 'in a browser',
  server: 'on a server',
} as const

/** An hour in which something came, or was missed. */
export type HourTold = { readonly at: string; readonly says: Wording }

export type VersionTold = {
  readonly name: string
  readonly cameOut: string
  readonly runs: string
  readonly errors: string
}

/** All that is known of one problem: docs/specs/004-interface-design/pages.md, "The page of a problem". */
export type ProblemPage = {
  readonly thing: Thing
  /** Where it goes wrong. */
  readonly where: Wording
  readonly hours: readonly HourTold[]
  readonly done: readonly Done[]
  readonly whys: readonly Thing[]
  /** The newest first. */
  readonly versions: readonly VersionTold[]
  /** How many versions there are besides, or null when these are all. */
  readonly moreVersions: Wording | null
  readonly platforms: readonly { readonly name: string; readonly errors: string }[]
  /** Where in the makers' own code it arose. */
  readonly spots: readonly {
    readonly name: string
    readonly version: string
    readonly errors: string
  }[]
  /** The pages of a site on which its errors came. */
  readonly pages: readonly { readonly name: string; readonly errors: string }[]
  /** How many pages had errors besides, or null when these are all. */
  readonly morePages: Wording | null
}

const hoursOf = (
  { hours: { from, came, missed } }: ProblemWhole['problem'],
  clock: Clock,
): HourTold[] =>
  came.flatMap((errors, nth) => {
    const about = Math.round(Number(missed[nth]))
    if (errors + about === 0) return []

    const were = about === 1 ? 'was' : 'were'
    const expected = say`about ${Count.inDigits(about)} ${were} expected and did not come`
    const says =
      about === 0
        ? say`${Count.of(errors, 'error')}`
        : say`${errors === 0 ? '' : `${Count.of(errors, 'error')}, and `}${expected}`
    return [{ at: clock.time(from + nth * HOUR), says }]
  })

const versionIn = ({ version, runs, errors }: InVersion, clock: Clock): VersionTold => ({
  name: version.name,
  cameOut: clock.moment(version.cameOut),
  runs: Count.inDigits(runs),
  errors: Count.inDigits(errors),
})

export const ProblemPage = {
  of: (product: string, whole: ProblemWhole, clock: Clock): ProblemPage => {
    const { problem, history, whys, users } = whole
    const { step, place, versions, ranOn, spots, pages, first } = problem
    const newest = versions.toReversed()
    const more = newest.length - MOST_VERSIONS
    const morePages = pages.length - MOST_PAGES
    return {
      thing: Thing.whole({ product, problem }, clock),
      where: say`It goes wrong in the step "${step}", ${PLACES[place]}.`,
      hours: hoursOf(problem, clock),
      done: [...Story.of(history, clock), Story.firstError(first, clock)],
      whys: whys.map((why) => Thing.ofWhy({ product, users, why }, clock)),
      versions: newest.slice(0, MOST_VERSIONS).map((one) => versionIn(one, clock)),
      moreVersions: more > 0 ? say`${Count.of(more, 'version')} came out before those.` : null,
      platforms: ranOn.map(({ platform, version, errors }) => ({
        name: version === null ? platform : `${platform} ${version}`,
        errors: Count.inDigits(errors),
      })),
      spots: spots.map(({ file, line, version, errors }) => ({
        name: `${file}:${line}`,
        version,
        errors: Count.inDigits(errors),
      })),
      pages: pages
        .slice(0, MOST_PAGES)
        .map(({ page, errors }) => ({ name: page, errors: Count.inDigits(errors) })),
      morePages: morePages > 0 ? say`${Count.of(morePages, 'more page')} had errors.` : null,
    }
  },
} as const
