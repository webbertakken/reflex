import type { ReportWhole } from '@reflex/ledger'
import { Task } from '@reflex/tasks'
import type { Clock } from './clock.ts'
import { Handover } from './handover.ts'
import { ReportTold } from './report-told.ts'
import { say, type Wording } from './wording.ts'

const WORDS = {
  received: 'Repair it?',
  wished: 'Build it?',
  asking: 'Answer it?',
  back: 'Came back',
  waiting: 'Waiting',
  'in hand': 'In hand',
  joined: 'Joined',
  left: 'Left',
  'not out': 'Not out yet',
  answered: 'Answered',
  declined: 'Declined',
  settled: 'Settled',
} as const

/** Where a report stands for its makers: docs/specs/016-reports/reports.md, "Its page". */
export type ReportStanding = keyof typeof WORDS

const of = ({
  task,
  answers,
  isLeft,
  isSettled,
  joined,
  stands,
  kind,
}: ReportWhole): ReportStanding => {
  if (task && Task.isAsking(task)) return 'asking'
  if (task?.state === 'waiting' || task?.state === 'in hand') return task.state
  if (isLeft) return 'left'
  if (joined !== null && (answers.length === 0 || stands === 'back')) return 'joined'
  if (answers.at(-1)?.out === null) return 'not out'
  if (stands === 'back') return 'back'
  if (isSettled) return 'settled'
  if (stands === 'declined') return 'declined'
  if (stands === 'done') return 'answered'
  return kind === 'bug' ? 'received' : 'wished'
}

export const ReportStanding = {
  of,

  word: (standing: ReportStanding): string => WORDS[standing],

  /** The same among others, where no word asks. */
  inList: (standing: ReportStanding): string => {
    if (standing === 'received' || standing === 'wished') return 'Waits for you'
    return standing === 'asking' ? 'Its agent asks something' : WORDS[standing]
  },

  /** Whether it waits for a person, who is its maker. */
  needsOne: (standing: ReportStanding): boolean =>
    standing === 'received' ||
    standing === 'wished' ||
    standing === 'back' ||
    standing === 'asking',

  /** How it stands in one sentence, or null where a person has to choose, and is told what that brings. */
  says: (report: ReportWhole, clock: Clock): Wording | null => {
    const [standing, name] = [of(report), ReportTold.nameOf(report)]
    const last = report.answers.at(-1)
    switch (standing) {
      case 'received':
      case 'wished':
        return null
      case 'asking':
      case 'waiting':
      case 'in hand':
        return Handover.inHand(report.task, clock)
      case 'joined':
        return report.stands === 'back'
          ? say`An error came in spite of its answer. Whoever repairs that tells ${name}.`
          : say`Whoever ends that answers ${name} too.`
      case 'left':
        return say`A person left it as it is. ${name} still reads that it was received.`
      case 'not out':
        return say`${name} reads the answer once ${{ is: 'version', text: String(last?.version) }} came out.`
      default: {
        const since = ReportTold.lastRead(report)?.out
        return (
          ReportTold.stars(report) ??
          (since
            ? say`${name} was told ${clock.ago(since)}, and did not say yet whether that is right.`
            : null)
        )
      }
    }
  },
} as const
