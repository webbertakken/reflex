import type { ReportsListed, ReportWhole } from '@reflex/ledger'
import type { Clock } from './clock.ts'
import { Count } from './count.ts'
import { FROM_A_USER } from './from-a-user.ts'
import { ReportStanding } from './report-standing.ts'
import { ReportTold } from './report-told.ts'
import { say, Wording } from './wording.ts'

/** So many stand on one page (default). */
const MOST = 50

/** A report in the list of all of them. */
export type ReportRow = {
  readonly number: number
  readonly title: string
  readonly from: string
  readonly standing: ReportStanding
  /** How it stands, as in `Answered, 5 of 5 stars`. */
  readonly stands: string
}

/** All reports of a project, or those with some words: docs/specs/016-reports/reports.md, "The list". */
export type ReportsPage = {
  readonly project: string
  readonly says: Wording
  readonly words: string
  readonly rows: readonly ReportRow[]
  /** The address of those that came before these, or null when these are the last. */
  readonly older: string | null
}

const wordsIn = (words: string): readonly string[] => words.split(/\s+/).filter((one) => one !== '')

const rowOf = (report: ReportWhole, clock: Clock): ReportRow => {
  const standing = ReportStanding.of(report)
  const stars = ReportTold.lastRead(report)?.stars ?? null
  const isAnswered = standing === 'settled' || standing === 'answered' || standing === 'back'
  return {
    number: report.number,
    title: report.title,
    from: ReportTold.from(report, clock),
    standing,
    stands: [
      ReportStanding.inList(standing),
      ...(stars !== null && isAnswered ? [`${stars.given} of 5 stars`] : []),
    ].join(', '),
  }
}

export const ReportsPage = {
  /** What the ledger is asked for. */
  asked: (words: string, before: number | null) => ({ words: wordsIn(words), before, most: MOST }),

  of: (
    project: string,
    { all, reports, hasMore }: ReportsListed,
    words: string,
    clock: Clock,
  ): ReportsPage => {
    const [last, isFound] = [reports.at(-1), wordsIn(words).length > 0]
    const query = new URLSearchParams({
      ...(isFound ? { find: words } : {}),
      before: String(last?.number),
    })
    const many = Count.of(all, 'report')
    return {
      project,
      says:
        all === 0
          ? isFound
            ? say`No report has all of these words.`
            : say`Nobody reported anything yet.`
          : isFound
            ? say`${many} with these words.`
            : say`${many} from people.`,
      words,
      rows: reports.map((one) => rowOf(one, clock)),
      older: hasMore ? `/${project}/reports?${query}` : null,
    }
  },

  text: ({ project, says, rows, older }: ReportsPage): string =>
    [
      `# ${Wording.text(says)}`,
      '',
      ...(rows.length === 0 ? [] : [FROM_A_USER, '']),
      ...rows.flatMap(({ number, title, from, stands }) => [
        `- ${project}/reports/${number}: "${title.replaceAll(/\s+/g, ' ').replaceAll('"', "'")}"`,
        `  - ${from}. ${stands}.`,
      ]),
      ...(older === null ? [] : ['', `- more: ${older}&as=text`]),
      '',
    ].join('\n'),
} as const
