import { Words, type Vocabulary, type Word } from '@reflex/messages'
import { Column, onlyRow, type Sql } from './sql.ts'

const isWord = (value: object): value is Word => 'kind' in value && 'word' in value

/**
 * The words that left the vocabulary of a project, which an older version still tells for a while:
 * docs/specs/009-sending/messages.md, "The vocabulary".
 */
export const FormerWords = {
  in: (sql: Sql) => ({
    all: (): readonly Word[] =>
      sql.run(`SELECT word FROM former_words`).map((row) => Column.json(row, 'word', isWord)),

    /** Notes which words left as one vocabulary took the place of another, and which came back. */
    change: (before: Vocabulary, after: Vocabulary, now: number): void => {
      const stay = new Set(Words.of(after).map(Words.keyOf))
      const gone = Words.of(before).filter((word) => !stay.has(Words.keyOf(word)))
      sql.run(
        `INSERT OR REPLACE INTO former_words (key, word, gone)
        SELECT value ->> 'key', value -> 'word', ?2 FROM json_each(?1)`,
        JSON.stringify(gone.map((word) => ({ key: Words.keyOf(word), word }))),
        now,
      )
      sql.run(
        `DELETE FROM former_words WHERE key IN (SELECT value FROM json_each(?))`,
        JSON.stringify([...stay]),
      )
    },

    /** When each event left that did, by its words in JSON. */
    eventsGone: (): ReadonlyMap<string, number> =>
      new Map(
        sql
          .run(
            `SELECT word -> 'word' AS event, gone FROM former_words WHERE word ->> 'kind' = 'event'`,
          )
          .map((row) => [Column.text(row, 'event'), Column.number(row, 'gone')]),
      ),

    forget: (until: number): void => {
      sql.run(`DELETE FROM former_words WHERE gone <= ?`, until)
    },

    oldest: (): number | null =>
      Column.orNull(onlyRow(sql.run(`SELECT min(gone) AS gone FROM former_words`)), 'gone'),
  }),
} as const
