import { SharedNumber, Tally } from '@reflex/counting'
import type { ToldRepository, Vocabulary } from '@reflex/messages'
import { Column, type Sql } from './sql.ts'

type Counted = 'repositories' | 'folders'

/** How many repositories and folders came by one way in, or by all of them together. */
export type CameBy = {
  /** Null for all ways in together: a repository with two of them is one repository. */
  readonly way: string | null
  readonly repositories: number | null
  readonly folders: number | null
}

/** The same of the last whole month, with the repositories of the one before it. */
export type WaysLately = {
  readonly month: number
  /** All ways in together stand first. */
  readonly ways: readonly (CameBy & { readonly before: number | null })[]
}

/** Stands for all ways in together, which no way in is called. */
const ALL = ''

/** As large as a tally can be, so that no other has to fold to be compared with it. */
const NOBODY = Tally.of(SharedNumber.last, [])

/** How many repositories the makers expect by one way in, or by all of them. */
const expectedBy = (way: string, ways: Vocabulary['ways']): number =>
  Object.entries(ways)
    .filter(([one]) => way === ALL || way === one)
    .reduce((sum, [, repositories]) => sum + repositories, 0)

/** The repositories of a project, and the folders in them: a tally of their numbers for each month. */
export const Repositories = {
  in: (sql: Sql, ways: Vocabulary['ways']) => {
    const tallyOf = (month: number, counted: Counted, way: string): Tally | null => {
      const [kept] = sql.run(
        `SELECT seen FROM tallies WHERE month = ? AND counted = ? AND way = ?`,
        month,
        counted,
        way,
      )
      return kept === undefined ? null : Column.bytes(kept, 'seen')
    }

    /** Sees these numbers in a month, and writes nothing when their places are taken already. */
    const see = (
      numbers: readonly SharedNumber[],
      month: number,
      counted: Counted,
      way: string,
    ): void => {
      if (numbers.length === 0) return

      const kept = tallyOf(month, counted, way)
      const before = kept ?? tallyOf(month - 1, counted, way)
      const places =
        before === null ? Tally.placesFor(expectedBy(way, ways)) : Tally.placesAfter(before)
      const seen = numbers.reduce(Tally.add, kept ?? Tally.of(places, []))
      if (seen === kept) return

      sql.run(
        `INSERT INTO tallies (month, counted, way, seen) VALUES (?, ?, ?, ?)
        ON CONFLICT DO UPDATE SET seen = excluded.seen`,
        month,
        counted,
        way,
        seen,
      )
    }

    return {
      add: ({ number, way, folders }: ToldRepository, month: number): void => {
        for (const one of [ALL, way]) {
          see([number], month, 'repositories', one)
          see(folders, month, 'folders', one)
        }
      },

      /** What came by each way in, after all of them together. */
      byWay: (month: number): CameBy[] => {
        const counted = (what: Counted, way: string): number | null =>
          Tally.repositories(tallyOf(month, what, way) ?? NOBODY)

        return [ALL, ...Object.keys(ways)].map((way) => ({
          way: way === ALL ? null : way,
          repositories: counted('repositories', way),
          folders: counted('folders', way),
        }))
      },

      /** The numbers of all repositories that were seen in a month. */
      seenIn: (month: number): Tally => tallyOf(month, 'repositories', ALL) ?? NOBODY,
    }
  },
} as const
