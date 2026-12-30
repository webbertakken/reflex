import { capital } from './capital.ts'
import { Count } from './count.ts'
import type { HeldAgainst } from './happenings.ts'
import { HowMuch } from './how-much.ts'
import type { Stretch } from './stretch.ts'
import { say, type Wording } from './wording.ts'

type When = Pick<Stretch, 'within' | 'than'>

type Counts = Pick<HeldAgainst, 'now' | 'was'> & Partial<Pick<HeldAgainst, 'partly'>>

/** As in `, 12 % more than the day before.`, or only the end where nobody can tell or neither had any. */
const besideOf = ({ now, was, partly }: Counts, { than }: When): string => {
  if (partly) return `. ${partly}`
  return was === null || now + was === 0 ? '.' : `${HowMuch.beside(now, was, than)}.`
}

/** How often something came, in words that fit whatever it is called: a title is no noun. */
export const SaidOften = {
  /** The same as a sentence of its own, as in `12 % more than the day before.`, or null where nobody can tell. */
  beside: (counts: Counts, when: When): Wording | null => {
    const said = besideOf(counts, when).replace(/^[,.] (?:and )?/, '')
    return said === '.' ? null : say`${capital(said)}`
  },

  /** As in `Files sent, 71 times in 24 hours, 12 % more than the day before.` */
  times: (title: string, counts: Counts, when: When): Wording => {
    const often = counts.now === 0 ? 'not once' : Count.times(counts.now)
    return say`${title}, ${often} ${when.within}${besideOf(counts, when)}`
  },

  /** As in `Playing: 297 in 24 hours, 12 % more than the day before.`, of several things together. */
  count: (
    title: string,
    counts: Counts,
    when: When,
    /** What it counts, as in `games`, or null where nobody says. */
    of: string | null = null,
  ): Wording =>
    say`${title}: ${Count.inDigits(counts.now)}${of === null ? '' : ` ${of}`} ${when.within}${besideOf(counts, when)}`,

  /** As in `57 visits in 24 hours, 12 % more than the day before.`, by a word that its makers have for it. */
  many: (
    [one, more]: readonly [one: string, more: string],
    counts: Counts,
    when: When,
    /** Whether the number is worked out, and not counted. */
    isAbout = false,
  ): Wording => {
    const many = counts.now === 0 ? 'No' : `${isAbout ? 'About ' : ''}${Count.inDigits(counts.now)}`
    return say`${many} ${counts.now === 1 ? one : more} ${when.within}${besideOf(counts, when)}`
  },
} as const
