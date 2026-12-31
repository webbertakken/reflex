/** How a report stands, as its reporter reads it: docs/specs/016-reports/reports.md, "The answer". */
export type Stands = 'received' | 'looking' | 'done' | 'declined' | 'back'

/** What the reporter said of an answer. */
export type Stars = { readonly given: number; readonly words: string | null; readonly at: number }

/** What an answer tells of its report. */
type Told = {
  /** Which one holds what was asked for, or null when that will not be done. */
  readonly version: string | null
  /** Since when the reporter can read it, or null while it waits for its version. */
  readonly out: number | null
  readonly points: number
  readonly stars: Stars | null
  /** When an error came in spite of what it says, or null. */
  readonly undone?: number | null
}

/** From so many stars on it is a yes, and up to so many it is a no once it has words. */
const YES = 4
const NO = 2

const lastOut = (answers: readonly Told[]): Told | undefined =>
  answers.findLast(({ out }) => out !== null)

const isBack = ({ stars, undone = null }: Told): boolean =>
  undone !== null || (stars !== null && stars.given <= NO && stars.words !== null)

/** What the answers to one report come to, the first one first. */
export const Answer = {
  stands: (answers: readonly Told[], isInHand: boolean): Stands => {
    if (isInHand || answers.at(-1)?.out === null) return 'looking'
    const last = lastOut(answers)
    if (last === undefined) return 'received'
    if (isBack(last)) return 'back'
    return last.version === null ? 'declined' : 'done'
  },

  /** Whether the reporter said that it is as it should be. No count can prove that. */
  isSettled: (answers: readonly Told[]): boolean => {
    const last = lastOut(answers)
    return last !== undefined && !isBack(last) && (last.stars?.given ?? 0) >= YES
  },

  /** What it earned. A report that came back has to be answered again first. */
  points: (answers: readonly Told[]): number => {
    const last = lastOut(answers)
    return last === undefined || isBack(last) ? 0 : last.points
  },
} as const
