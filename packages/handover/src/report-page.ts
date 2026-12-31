import type { AnswerKept, ReportLookedAt, ReportWhole } from '@reflex/ledger'
import { GoesWith } from '@reflex/reports'
import { Choice } from './choice.ts'
import type { Clock } from './clock.ts'
import { InHand, type Said } from './in-hand.ts'
import { ReportStanding } from './report-standing.ts'
import { ReportTold, type PictureShown } from './report-told.ts'
import { Story, type Done } from './story.ts'
import { Thing } from './thing.ts'
import { say, type Wording } from './wording.ts'

/** What its reporter was told, and what they said of it. */
export type AnswerShown = {
  readonly nth: number
  readonly words: string
  /** As in `Done in 1.4.3. Ada can read it since 08:29.` */
  readonly says: Wording
  readonly picture: PictureShown | null
  /** How many of five, with their words. */
  readonly stars: { readonly given: number; readonly said: Said | null } | null
}

/** Something that came along, by its name. */
type Along = { readonly name: string; readonly value: string }

/** All that is known of one report: docs/specs/016-reports/reports.md, "Its page". */
export type ReportPage = {
  readonly project: string
  readonly number: number
  readonly standing: ReportStanding
  readonly word: string
  readonly name: string
  readonly title: string
  /** As in `A bug from Ada, 08:29`. */
  readonly from: string
  /** All that they wrote. */
  readonly words: string | null
  readonly says: Wording | null
  /** What an agent asks, or why it gave the report back. */
  readonly said: Said | null
  readonly withoutYou: Wording | null
  readonly choices: readonly Choice[]
  /** What somebody needs who answers it themselves, or null while an agent has it. */
  /** What it goes with, or null when it stands alone. */
  readonly goesWith: { readonly at: string; readonly says: string } | null
  /** Whether it can be joined to something else. */
  readonly canJoin: boolean
  /** Who wrote the same, and reads the same answer. */
  readonly others: readonly {
    readonly number: number
    readonly title: string
    readonly name: string
  }[]
  readonly answering: {
    readonly newest: string | null
    readonly mostPoints: number
    readonly isFirst: boolean
  } | null
  readonly picture: PictureShown | null
  /** The last one first. */
  readonly answers: readonly AnswerShown[]
  readonly along: readonly Along[]
  readonly errors: readonly { readonly at: string; readonly said: string }[]
  readonly points: number
  readonly done: readonly Done[]
}

const answerOf = (
  project: string,
  report: ReportWhole,
  answer: ReportWhole['answers'][number],
  clock: Clock,
): AnswerShown => {
  const isToldThere = ReportStanding.of(report) === 'back' && answer === ReportTold.lastRead(report)
  const [name, { nth, words, stars }] = [ReportTold.nameOf(report), answer]
  return {
    nth,
    words,
    says: say`${endOf(answer)} ${readBy(name, answer, clock)}`,
    picture: answer.hasPicture
      ? {
          at: `/${project}/${ReportTold.within(report)}/answers/${nth}/picture`,
          says: `How it looks now, as ${name} was shown`,
        }
      : null,
    stars: stars && {
      given: stars.given,
      // Beside what a person has to choose these words stand already.
      said:
        stars.words && !isToldThere
          ? { words: stars.words.trim(), by: name, at: clock.moment(stars.at) }
          : null,
    },
  }
}

const endOf = ({ version }: AnswerKept): Wording =>
  version === null ? say`It will not be done.` : say`Done in ${{ is: 'version', text: version }}.`

const readBy = (name: string, { out, version }: AnswerKept, clock: Clock): string =>
  out === null
    ? `${name} can read it once ${version} came out.`
    : `${name} can read it since ${clock.moment(out)}.`

const alongIn = ({ version, page, context }: ReportWhole): readonly Along[] => [
  ...(version === null ? [] : [{ name: 'Version', value: version }]),
  ...(page === null ? [] : [{ name: 'Page', value: page }]),
  ...context.map(([name, value]) => ({ name, value })),
]

/** What its makers can do: hand it over, answer it or leave it, and take that back. */
const choicesOf = (
  project: string,
  report: ReportWhole,
  { standing, mayGoWith }: { readonly standing: ReportStanding; readonly mayGoWith: number | null },
  clock: Clock,
): readonly Choice[] => {
  const { hand, handAgain, join, part } = Choice.ofReport
  const name = ReportTold.nameOf(report)
  const asked = report.task && InHand.asking(report.task, clock)
  if (asked) return asked.choices
  if (standing === 'left') return [hand(report.kind, name), Choice.askAgain]
  if (standing === 'received' || standing === 'wished' || standing === 'back') {
    const choices = ReportTold.choices(project, report)
    return mayGoWith === null ? choices : [join(mayGoWith, name), ...choices]
  }
  if (standing === 'joined') return report.stands === 'back' ? [] : [part]
  if (standing === 'waiting' || standing === 'in hand') {
    const back = report.task && InHand.toTakeBack(report.task, clock.now)
    return back === null ? [] : [back]
  }
  return [handAgain(name)]
}

export const ReportPage = {
  of: (
    project: string,
    { report, history, newest, others, mayGoWith }: ReportLookedAt,
    clock: Clock,
  ): ReportPage => {
    const standing = ReportStanding.of(report)
    const thing = Thing.ofReport(project, report, clock)
    const { task, details, title } = report
    const said =
      standing === 'asking' || standing === 'waiting'
        ? task && (InHand.asking(task, clock)?.said ?? InHand.said(task, clock))
        : standing === 'back'
          ? ReportTold.saidOfAnswer(report, clock)
          : null
    return {
      project,
      number: report.number,
      standing,
      word: ReportStanding.word(standing),
      name: ReportTold.nameOf(report),
      title,
      from: ReportTold.from(report, clock),
      words: details?.trim() || null,
      says: ReportStanding.says(report, clock),
      said,
      withoutYou: ReportStanding.needsOne(standing) ? thing.withoutYou : null,
      choices: choicesOf(project, report, { standing, mayGoWith }, clock),
      goesWith: report.joined && {
        at: `/${project}/${GoesWith.address(report.joined)}`,
        says: ReportTold.goesWith(report.joined),
      },
      canJoin: standing === 'received' || standing === 'wished' || standing === 'back',
      others: others.map(ReportTold.alike),
      answering:
        task?.state === 'in hand'
          ? null
          : { newest, mostPoints: ReportTold.mostPoints, isFirst: report.answers.length === 0 },
      picture: ReportTold.picture(project, report),
      answers: report.answers.map((one) => answerOf(project, report, one, clock)).toReversed(),
      along: alongIn(report),
      errors: report.errors.map(({ at, said: words }) => ({
        at: clock.exact(Date.parse(at)),
        said: words,
      })),
      points: report.points,
      done: Story.of(history, clock),
    }
  },
} as const
