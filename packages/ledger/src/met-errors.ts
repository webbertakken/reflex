import type { Message, Place, ToldError, Vocabulary } from '@reflex/messages'
import { KnownSentence } from '@reflex/problems'
import { SourceMap, SourceSpot, type PackedSpot, type Spot } from '@reflex/spots'
import { RepairsAtRisk } from './repairs-at-risk.ts'
import { Spots } from './spots.ts'
import { Column, onlyRow, type Sql } from './sql.ts'

/** What an unknown error says, and the file of an error that no file tells apart. */
export const NOTHING = ''

/** An error of a message, by the number of its problem, which is new when this is its first. */
export type MetError = {
  readonly problem: number
  readonly isNew: boolean
  readonly sentence: KnownSentence | null
  readonly on: ToldError['on']
  readonly times: number
  readonly page: string | null
  /** Where it arose, or null when it does not say so or nothing tells it. */
  readonly spot: Spot | null
  /** Whether it says where it arose, and that is not known here. */
  readonly isUnmapped: boolean
}

type Told = Pick<Message, 'place' | 'version' | 'errors'>

/** What tells one problem from another in a place. */
type Known = { readonly step: string; readonly words: string; readonly file: string }

type Located = Known & { readonly error: ToldError; readonly spot: Spot | null }

/** A sentence that the vocabulary no longer has is still what the error said. */
export const sentenceIn =
  ({ sentences }: Pick<Vocabulary, 'sentences'>) =>
  (words: string): KnownSentence | null =>
    words === NOTHING ? null : (KnownSentence.of(words, sentences) ?? { words, owner: 'project' })

const ownFile = (spot: Spot | null): string =>
  spot !== null && SourceMap.isOwn(spot) ? spot.file : NOTHING

/** Finds the problem of each error: docs/specs/007-problems/problems.md, "One problem". */
export const MetErrors = {
  in: (sql: Sql, vocabulary: Pick<Vocabulary, 'sentences'>) => {
    const [spots, atRisk, sentenceOf] = [
      Spots.in(sql),
      RepairsAtRisk.in(sql),
      sentenceIn(vocabulary),
    ]

    /** Anybody could write a name in the place of a file, so without a key only a source map tells one. */
    const locate = (version: string, error: ToldError, hasKey: boolean): Located => {
      const { step, words = NOTHING, at = [] } = error
      const spot = spots.find(version, hasKey ? at : at.filter((one) => !SourceSpot.isIn(one)))
      return { error, step, words, spot, file: words === NOTHING ? ownFile(spot) : NOTHING }
    }

    /** Whether the same visit told it before, when no page could know that it was the same file. */
    const isToldBefore = (version: string, { error, file }: Located): boolean =>
      (error.earlier ?? []).some(
        (at: readonly PackedSpot[]) => ownFile(spots.find(version, at)) === file,
      )

    /** The errors of a message as far as each is one of a run: a run tells the same problem once. */
    const oncePerRun = ({ place, version, errors }: Told, hasKey: boolean): readonly Located[] => {
      const located = errors.map((error) => locate(version, error, hasKey))
      if (place === 'server') return located
      const first = located.filter((one) => !isToldBefore(version, one))
      return [
        ...new Map(
          first.map((one) => [JSON.stringify([one.step, one.words, one.file]), one]),
        ).values(),
      ]
    }

    const numberOf = (place: Place, { step, words, file }: Known): number | null => {
      const [row] = sql.run(
        `SELECT number FROM problems WHERE place = ? AND step = ? AND words = ? AND file = ?`,
        place,
        step,
        words,
        file,
      )
      return row === undefined ? null : Column.number(row, 'number')
    }

    const begin = (place: Place, { step, words, file }: Known, now: number): number =>
      Column.number(
        onlyRow(
          sql.run(
            `INSERT INTO problems (place, step, words, file, first) VALUES (?, ?, ?, ?, ?)
            RETURNING number`,
            place,
            step,
            words,
            file,
            now,
          ),
        ),
        'number',
      )

    return {
      /** The errors of a message, each as the number of its problem; a new one begins here. */
      of: (told: Told, now: number, hasKey: boolean): readonly MetError[] => {
        const { place, version } = told
        const cameBack = new Set<number>()

        /** The problem of another file, or of none, whose repair this error speaks against. */
        const spokenAgainst = ({ step, file }: Known): number | null => {
          if (file === NOTHING) return null
          const number = atRisk.by({ place, step, file, version }, cameBack, now)
          if (number !== null) cameBack.add(number)
          return number
        }

        return oncePerRun(told, hasKey).map((one) => {
          const known = numberOf(place, one) ?? spokenAgainst(one)
          return {
            problem: known ?? begin(place, one, now),
            isNew: known === null,
            sentence: sentenceOf(one.words),
            on: one.error.on,
            times: one.error.times ?? 1,
            page: one.error.page ?? null,
            spot: one.spot,
            isUnmapped: one.spot === null && (one.error.at ?? []).length > 0,
          }
        })
      },
    }
  },
} as const
