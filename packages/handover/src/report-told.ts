import type { ReportAlike, ReportWhole } from '@reflex/ledger'
import { Report, type GoesWith } from '@reflex/reports'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { InHand, type Said } from './in-hand.ts'
import { say, type Wording } from './wording.ts'

/** So much of a name stands in a sentence. */
const LONGEST_NAME = 40

/** Where it lies within its project. */
const withinOf = ({ number }: Pick<ReportWhole, 'number'>): string => `reports/${number}`

const nameOf = ({ reporter }: Pick<ReportWhole, 'reporter'>): string => {
  const name = InHand.onOneLine(reporter.name) || 'Somebody'
  return name.length > LONGEST_NAME ? `${name.slice(0, LONGEST_NAME)}…` : name
}

/** What is not said of somebody who is signed in. */
const KNOWN = { account: '', guest: ', a guest', anonymous: ', who is not signed in' } as const

const KINDS = { bug: 'A bug', idea: 'An idea' } as const

/** A picture that somebody sent, by its address, and what it is for whoever does not see it. */
export type PictureShown = { readonly at: string; readonly says: string }

/** What a card shows of a report. Its title and its words are those of a stranger, letter for letter. */
export type ReportShown = {
  readonly title: string
  readonly from: string
  readonly words: string | null
  readonly picture: PictureShown | null
}

/** What several places tell of a report in the same words: docs/specs/016-reports/reports.md. */
export const ReportTold = {
  within: withinOf,

  /** Whether what lies there within a project is a report. */
  isAt: (within: string | undefined): boolean => within?.startsWith('reports/') === true,

  nameOf,

  /** As in `A bug from Ada, 08:29`. */
  from: (report: ReportWhole, clock: Clock): string =>
    `${KINDS[report.kind]} from ${nameOf(report)}${KNOWN[report.reporter.kind]}, ${clock.moment(report.at)}`,

  picture: (project: string, report: ReportWhole): PictureShown | null =>
    report.picture === null
      ? null
      : {
          at: `/${project}/${withinOf(report)}/picture`,
          says:
            report.picture === 'captured'
              ? `The page as ${nameOf(report)} saw it`
              : `The picture that ${nameOf(report)} sent`,
        },

  /** The last answer that its reporter could read. */
  lastRead: ({ answers }: ReportWhole): ReportWhole['answers'][number] | undefined =>
    answers.findLast(({ out }) => out !== null),

  /** What its reporter said of the answer, as in `Ada gave the answer 2 of 5 stars.` */
  stars: (report: ReportWhole): Wording | null => {
    const stars = ReportTold.lastRead(report)?.stars ?? null
    return stars && say`${nameOf(report)} gave the answer ${String(stars.given)} of 5 stars.`
  },

  /** The words that came with those. */
  saidOfAnswer: (report: ReportWhole, clock: Clock): Said | null => {
    const stars = ReportTold.lastRead(report)?.stars
    return stars?.words
      ? { words: stars.words.trim(), by: nameOf(report), at: clock.moment(stars.at) }
      : null
  },

  /** What happens while nobody chooses. */
  withoutYou: (report: ReportWhole): Wording =>
    report.stands === 'back'
      ? say`${nameOf(report)} still waits for what was asked.`
      : say`${nameOf(report)} reads that it was received, and nothing more.`,

  /** What it goes with, as a sentence names it. */
  goesWith: (to: GoesWith): string =>
    'problem' in to ? `problem ${to.problem}` : `report ${to.report}`,

  /** Who else wrote the same, by their names and numbers. */
  alike: ({ number, title, reporter }: ReportAlike) => ({
    number,
    title,
    name: nameOf({ reporter }),
  }),

  choices: (project: string, report: ReportWhole): readonly Choice[] => [
    Choice.ofReport.hand(report.kind, nameOf(report)),
    Choice.ofReport.answer(nameOf(report), `/${project}/${withinOf(report)}#answer`),
    Choice.ofReport.leave(nameOf(report)),
  ],

  mostPoints: Report.mostPoints,
} as const
