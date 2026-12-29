import type { Place } from '@reflex/messages'
import { Version } from '@reflex/problems'
import { SourceMap } from '@reflex/spots'
import { Spots } from './spots.ts'
import { Column, type Sql } from './sql.ts'
import { Versions } from './versions.ts'

/** An unknown error in a file that has no problem yet. */
type NewHere = {
  readonly place: Place
  readonly step: string
  readonly file: string
  readonly version: string
}

type Repaired = { readonly number: number; readonly file: string; readonly repairedIn: string }

const nameOf = (file: string): string => file.slice(file.lastIndexOf('/') + 1)

/**
 * The repairs that would be proven by a silence which proves nothing, for their errors come under
 * another file by now: docs/specs/007-problems/problems.md, "Before the file was known".
 */
export const RepairsAtRisk = {
  in: (sql: Sql) => {
    const [spots, versions] = [Spots.in(sql), Versions.in(sql)]

    /** The unknown errors of a step whose repair holds until now, the one repaired last first. */
    const holding = (place: Place, step: string): readonly Repaired[] =>
      sql
        .run(
          `SELECT number, file, task ->> 'version' AS repaired_in
          FROM problems JOIN tasks ON tasks.id = (SELECT max(id) FROM tasks
            WHERE tasks.problem = number AND task ->> 'state' <> 'taken back')
          WHERE place = ? AND step = ? AND words = '' AND only_counted IS NULL
            AND failed IS NULL AND task ->> 'state' = 'repaired'
          ORDER BY tasks.id DESC`,
          place,
          step,
        )
        .map((row) => ({
          number: Column.number(row, 'number'),
          file: Column.text(row, 'file'),
          repairedIn: Column.text(row, 'repaired_in'),
        }))

    /** Whether some of its errors may have come from any file, for no source map told more of them. */
    const isOfAnyFile = (number: number): boolean =>
      spots.of(number).some(SourceMap.isOwn) ||
      sql.run(
        `SELECT 1 FROM errors WHERE problem = ? AND NOT EXISTS (
          SELECT 1 FROM maps WHERE maps.version = errors.version) LIMIT 1`,
        number,
      ).length > 0

    return {
      /** The problem whose repair this error speaks against, or null when there is none. */
      by: (
        { place, step, file, version }: NewHere,
        except: ReadonlySet<number>,
        now: number,
      ): number | null => {
        const spoke = versions.heard(place, version) ?? { name: version, cameOut: now }

        /** Whether the file may be the old one under a new name, as far as source maps can tell. */
        const isNewNameOf = (old: string, repair: Version): boolean => {
          if (spots.isIn(version, old)) return false
          const before = spots.versions().filter((name) => {
            const other = versions.heard(place, name)
            return other !== null && !Version.holds(other, repair)
          })
          const wasIn = (one: string): boolean => before.some((name) => spots.isIn(name, one))
          return wasIn(old) && !wasIn(file)
        }

        const against = holding(place, step).filter(({ number, file: old, repairedIn }) => {
          const repair = versions.find(place, repairedIn)
          if (except.has(number) || !Version.holds(spoke, repair)) return false
          return old === '' ? isOfAnyFile(number) : isNewNameOf(old, repair)
        })
        const one = against.find(({ file: old }) => nameOf(old) === nameOf(file)) ?? against[0]
        if (one === undefined) return null

        if (one.file !== '') {
          sql.run(`UPDATE problems SET file = ? WHERE number = ?`, file, one.number)
        }
        return one.number
      },
    }
  },
} as const
