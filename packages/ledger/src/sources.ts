import { SourcesTold } from '@reflex/messages'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

export type Source = {
  readonly number: number
  readonly name: string
  /** Whether its makers said that it is there to stay, unlike a run of a test. */
  readonly isLasting: boolean
  /** When it wrote its last line, or null before it wrote any. */
  readonly last: number | null
}

/** The last line of a source that wrote none yet. */
const NEVER = 0

/** Where the code lies on the machine of its makers, and what opens it there. */
export type CodeHome = Pick<SourcesTold, 'folders' | 'editor'>

const sourceIn = (row: Row): Source => ({
  number: Column.number(row, 'number'),
  name: Column.text(row, 'name'),
  isLasting: Column.number(row, 'lasting') === 1,
  last: Column.number(row, 'last') || null,
})

export const Sources = {
  in: (sql: Sql) => ({
    /** The number of each by its name, once its last line is known. One that is new gets a number. */
    wrote: (last: ReadonlyMap<string, number>): ReadonlyMap<string, number> =>
      new Map(
        sql
          .run(
            `INSERT INTO sources (name, lasting, last) SELECT value ->> 0, 0, value ->> 1 FROM json_each(?)
            WHERE true ON CONFLICT (name) DO UPDATE SET last = max(last, excluded.last) RETURNING *`,
            JSON.stringify([...last]),
          )
          .map((row) => [Column.text(row, 'name'), Column.number(row, 'number')]),
      ),

    all: (): readonly Source[] => sql.run(`SELECT * FROM sources ORDER BY name`).map(sourceIn),

    /** Takes what is said in the place of what was said before. */
    tell: ({ lasting, folders, editor }: SourcesTold): void => {
      sql.run(`UPDATE sources SET lasting = 0`)
      sql.run(
        `INSERT INTO sources (name, lasting, last) SELECT DISTINCT value, 1, ${NEVER} FROM json_each(?)
        WHERE true ON CONFLICT (name) DO UPDATE SET lasting = 1`,
        JSON.stringify(lasting),
      )
      sql.run(
        `INSERT INTO code_folder (only, folders, editor) VALUES (1, ?, ?)
        ON CONFLICT DO UPDATE SET folders = excluded.folders, editor = excluded.editor`,
        JSON.stringify(folders),
        editor,
      )
    },

    home: (): CodeHome => {
      const folders = sql
        .run(`SELECT value AS folder FROM code_folder, json_each(folders) ORDER BY key`)
        .map((row) => Column.text(row, 'folder'))
      const [row] = sql.run(`SELECT editor FROM code_folder`)
      return { folders, editor: SourcesTold.editorIn(row ? Column.text(row, 'editor') : '') }
    },

    /** When the last line was written, or null before any was. */
    last: (): number | null => {
      const row = onlyRow(sql.run(`SELECT nullif(max(last), ${NEVER}) AS last FROM sources`))
      return Column.orNull(row, 'last')
    },

    /** Forgets each of which nothing came for so long, unless it is lasting. */
    forget: (until: number): void => {
      sql.run(`DELETE FROM sources WHERE last < ? AND lasting = 0`, until)
    },
  }),
} as const
