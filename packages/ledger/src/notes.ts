import { Vocabulary } from '@reflex/messages'
import { Note, Signal, type NoteKind } from '@reflex/notes'
import type { MessagesTaken, TooMany } from './messages-taken.ts'
import type { Done, Refused } from './repairs.ts'
import { Column, onlyRow, type Row, type Sql } from './sql.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** For how long whoever wrote a note can take it back (default). */
const TAKEN_BACK_WITHIN = HOUR

/** So many problems are offered to whoever names none (default). */
const MOST_OFFERED = 5

/** What was written, as it was written. */
export type NoteKept = {
  /** What it goes by in an address: its number, or `repair-7` for what an agent said at the end of that. */
  readonly key: string
  readonly at: number
  readonly kind: NoteKind | null
  readonly title: string | null
  readonly says: string
  /** Null of a person. */
  readonly agent: string | null
  /** What it is about, by the address of each. */
  readonly about: readonly string[]
}

/** A repair that came out, by the problem that it mends. */
export type RepairOut = {
  readonly problem: number
  readonly at: number
  readonly stands: 'proven' | 'failed' | 'said'
}

/** What somebody asks of the days: when each of them begins and the last one ends, and which one they read. */
export type DayAsked = { readonly begins: readonly number[]; readonly nth: number }

export type DayKept = {
  /** How many were written on each of those days. */
  readonly each: readonly number[]
  /** Those of the one day, the last first. */
  readonly notes: readonly NoteKept[]
  /** The same of its repairs. */
  readonly repairs: readonly RepairOut[]
}

export type NoteTaken = {
  readonly number: number
  readonly isNew: boolean
  /** The problems that it may be about, where it names nothing. */
  readonly offers: readonly number[]
}

export type NotesFound = { readonly all: number; readonly first: readonly NoteKept[] }

/** Whether there is such a thing in the project. */
type IsThere = {
  readonly problem: (number: number) => boolean
  readonly report: (number: number) => boolean
  readonly measurement: (path: string) => boolean
  readonly event: (words: readonly string[]) => boolean
}

/** What an agent says was wrong as it ends a repair is a note as well, and is kept there alone. */
const ALL = `(
  SELECT CAST(number AS TEXT) AS key, at, kind, title, says, agent,
    (SELECT json_group_array(signal) FROM note_signals WHERE note = number) AS about
  FROM notes
  UNION ALL
  SELECT 'repair-' || id, task ->> 'at', '', NULL, task ->> 'found', task ->> 'agent',
    json_array(CAST(problem AS TEXT), task ->> 'version')
  FROM tasks WHERE problem IS NOT NULL AND task ->> 'found' IS NOT NULL
)`

const IN_ORDER = `ORDER BY at DESC, key DESC`

const isTexts = (value: object): value is readonly string[] =>
  Array.isArray(value) && value.every((one) => typeof one === 'string')

const noteIn = (row: Row): NoteKept => ({
  key: Column.text(row, 'key'),
  at: Column.number(row, 'at'),
  kind: row['kind'] === '' ? null : Column.oneOf(row, 'kind', Note.kinds),
  title: row['title'] === null ? null : Column.text(row, 'title'),
  says: Column.text(row, 'says'),
  agent: row['agent'] === null ? null : Column.text(row, 'agent'),
  about: Column.json(row, 'about', isTexts),
})

const refuse = (refused: string): Refused => ({ refused })

/** What agents and people wrote about their work: docs/specs/017-daybook/daybook.md. */
export const Notes = {
  /** Whether there is any, and whether its project can tell nothing else. */
  standing: (sql: Sql, vocabulary: Vocabulary) => {
    const hasNotes = sql.run(`SELECT 1 FROM ${ALL} LIMIT 1`).length > 0
    return { hasNotes, hasOnlyNotes: hasNotes && Vocabulary.isEmpty(vocabulary) }
  },

  in: (sql: Sql, messages: ReturnType<typeof MessagesTaken.in>, isThere: IsThere) => {
    const all = (where: string, ...values: readonly (string | number)[]): readonly NoteKept[] =>
      sql.run(`SELECT * FROM ${ALL} ${where}`, ...values).map(noteIn)

    /** The first of these that is not there. A version may not have told anything yet. */
    const missing = (about: readonly Signal[]): Refused | null => {
      const wrong = about.find((signal) => {
        if (signal.is === 'version') return false
        if (signal.is === 'event') return !isThere.event(signal.words)
        return signal.is === 'measurement'
          ? !isThere.measurement(signal.path)
          : !isThere[signal.is](signal.number)
      })
      return wrong === undefined ? null : refuse(`there is no ${Signal.address(wrong)}`)
    }

    const name = (number: number, about: readonly Signal[]): void => {
      for (const signal of about) {
        sql.run(
          `INSERT INTO note_signals (signal, note) VALUES (?, ?) ON CONFLICT DO NOTHING`,
          Signal.address(signal),
          number,
        )
      }
    }

    /** What was broken or mended around then, the last first. */
    const offers = (at: number): readonly number[] =>
      sql
        .run(
          `SELECT problem, max(put) AS put FROM tasks WHERE problem IS NOT NULL
            AND put <= ?1 AND (task ->> 'at' IS NULL OR task ->> 'at' >= ?2)
          GROUP BY problem ORDER BY put DESC LIMIT ?3`,
          at,
          at - DAY,
          MOST_OFFERED,
        )
        .map((row) => Column.number(row, 'problem'))

    const repairsOut = (from: number, until: number): readonly RepairOut[] =>
      sql
        .run(
          `SELECT problem, came_out, proven, failed FROM tasks
            JOIN problems ON problems.number = problem
            JOIN versions ON versions.place = problems.place AND name = task ->> 'version'
          WHERE task ->> 'state' = 'repaired' AND heard > 0 AND came_out >= ? AND came_out < ?
          ORDER BY came_out DESC, problem DESC`,
          from,
          until,
        )
        .map((row) => ({
          problem: Column.number(row, 'problem'),
          at: Column.number(row, 'came_out'),
          stands: row['failed'] !== null ? 'failed' : row['proven'] !== null ? 'proven' : 'said',
        }))

    return {
      take: (text: string, now: number, most = Infinity): NoteTaken | Refused | TooMany => {
        const reading = Note.read(text)
        if ('refused' in reading) return reading

        const { id, says, title = null, kind = '', about, agent = null, at = now } = reading.read
        const [there] = sql.run(`SELECT number FROM notes WHERE id = ?`, id)
        if (there !== undefined)
          return { number: Column.number(there, 'number'), isNew: false, offers: [] }
        const wrong = missing(about)
        if (wrong !== null) return wrong
        const full = messages.isFull('with key', most, now)
        if (full !== null) {
          messages.add('refused', 'with key', now)
          return full
        }

        return sql.whole(() => {
          messages.add('came', 'with key', now, Note.weight)
          const written = Math.min(at, now)
          const row = onlyRow(
            sql.run(
              `INSERT INTO notes (id, at, came, kind, title, says, agent)
              VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING number`,
              id,
              written,
              now,
              kind,
              title,
              says,
              agent,
            ),
          )
          const number = Column.number(row, 'number')
          name(number, about)
          return { number, isNew: true, offers: about.length === 0 ? offers(written) : [] }
        })
      },

      /** Names more that it is about. */
      name: (number: number, text: string): Done | Refused => {
        const reading = Note.readAbout(text)
        if ('refused' in reading) return reading
        const wrong =
          sql.run(`SELECT 1 FROM notes WHERE number = ?`, number).length === 0
            ? refuse(`there is no note ${number}`)
            : missing(reading.read.about)
        if (wrong !== null) return wrong
        sql.whole(() => {
          name(number, reading.read.about)
        })
        return { done: true }
      },

      takeBack: (number: number, now: number): Done | Refused =>
        sql.whole(() => {
          const gone = sql.run(
            `DELETE FROM notes WHERE number = ? AND came >= ? RETURNING number`,
            number,
            now - TAKEN_BACK_WITHIN,
          )
          if (gone.length === 0) return refuse('it is older than an hour, so write another one')
          sql.run(`DELETE FROM note_signals WHERE note = ?`, number)
          return { done: true }
        }),

      one: (number: number): NoteKept | null => all(`WHERE key = ?`, String(number))[0] ?? null,

      /** When the last one was written, or null without any. */
      last: (): number | null =>
        Column.orNull(onlyRow(sql.run(`SELECT max(at) AS at FROM ${ALL}`)), 'at'),

      day: ({ begins, nth }: DayAsked): DayKept => {
        const [from, until] = [Number(begins[nth]), Number(begins[nth + 1])]
        const moments = sql
          .run(
            `SELECT at FROM ${ALL} WHERE at >= ? AND at < ?`,
            Math.min(...begins),
            Math.max(...begins),
          )
          .map((row) => Column.number(row, 'at'))
        return {
          each: begins
            .slice(1)
            .map(
              (ends, at) =>
                moments.filter((moment) => moment >= Number(begins[at]) && moment < ends).length,
            ),
          notes: all(`WHERE at >= ? AND at < ? ${IN_ORDER}`, from, until),
          repairs: repairsOut(from, until),
        }
      },

      /** All of one kind, or so many of them, that were written before then. */
      ofKind: (kind: NoteKind, before: number, most: number): readonly NoteKept[] =>
        all(`WHERE kind = ? AND at < ? ${IN_ORDER} LIMIT ?`, kind, before, most),

      /** What names this signal. What ends a repair stands on the way of that already. */
      about: (signal: Signal): readonly NoteKept[] =>
        all(
          `WHERE key IN (SELECT CAST(note AS TEXT) FROM note_signals WHERE signal = ?) ${IN_ORDER}`,
          Signal.address(signal),
        ),

      find: (words: readonly string[], most: number): NotesFound => {
        if (words.length === 0) return { all: 0, first: [] }
        const has = words
          .map(() => `instr(lower(coalesce(title, '') || ' ' || says || ' ' || about), ?) > 0`)
          .join(' AND ')
        const found = all(`WHERE ${has} ${IN_ORDER}`, ...words.map((word) => word.toLowerCase()))
        return { all: found.length, first: found.slice(0, most) }
      },
    }
  },
} as const
