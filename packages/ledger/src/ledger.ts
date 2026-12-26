import { Day } from '@reflex/counting'
import { Message, Vocabulary, type Message as Told, type Place } from '@reflex/messages'
import { Events, type EventsOfDay } from './events.ts'
import { Projects, type CameBy } from './projects.ts'
import { Runs, type ByCause, type Span } from './runs.ts'
import { Schema } from './schema.ts'
import { Column, type Sql } from './sql.ts'
import { Users, type Used } from './users.ts'
import { Versions } from './versions.ts'
import { Visitors } from './visitors.ts'

const HOUR = 3_600_000

type Refused = { readonly refused: string }

type Setting = { readonly atHome: boolean }

/** What is kept of a product with this vocabulary, since the moment at which that began. */
const keptOf = (sql: Sql, { atHome }: Setting, vocabulary: Vocabulary, began: number) => {
  const [versions, runs, events] = [Versions.in(sql), Runs.in(sql), Events.in(sql)]
  const [visitors, projects, users] = [
    Visitors.in(sql),
    Projects.in(sql, vocabulary.ways),
    Users.in(sql, began),
  ]
  const read = Message.reader(vocabulary, { atHome })

  const count = (told: Told, now: number): void => {
    const [day, hour] = [Day.of(new Date(now)), now - (now % HOUR)]

    versions.hear(told.place, told.version, hour, now)
    runs.add(told, hour, now)
    events.add(told.events, told.by, day)
    if (told.place === 'browser' && told.visitor && told.by === 'person') {
      visitors.add(told.visitor)
    }
    if (told.place === 'machine' && told.project && told.by !== 'test') {
      projects.add(told.project, Day.month(day))
    }
  }

  return {
    vocabulary,

    /** Adds a message to the counts, or says why it is refused. */
    take: (text: string, now: number): { readonly counted: true } | Refused => {
      const reading = read(text, new Date(now))
      if ('refused' in reading) return reading

      sql.whole(() => count(reading.read, now))
      return { counted: true }
    },

    runs: (place: Place, span: Span): ByCause => runs.during(place, span),

    events: (days: { readonly from: Day; readonly to: Day }): EventsOfDay[] => events.during(days),

    /** How many projects and folders each way in brought in a month. */
    waysIn: (month: number): CameBy[] => projects.byWay(month),

    /** Who used the product in a month, or null when that month was not seen whole. */
    used: (month: number): Used | null => users.used(month, vocabulary.users),
  }
}

export type Kept = ReturnType<typeof keptOf>

/** All that Reflex keeps of one product. */
export const Ledger = {
  /** Opens the ledger in a database, which stays empty until a vocabulary is published. */
  open: (sql: Sql, setting: Setting) => {
    const load = (): Kept | null => {
      const [about] = Schema.isThere(sql) ? sql.run(`SELECT * FROM about`) : []
      if (about === undefined) return null

      const reading = Vocabulary.read(Column.text(about, 'vocabulary'))
      if ('refused' in reading) throw new Error(`the vocabulary that is kept: ${reading.refused}`)

      return keptOf(sql, setting, reading.read, Column.number(about, 'began'))
    }

    let kept = load()

    return {
      /** What is kept, or null of a product that never published a vocabulary. */
      kept: (): Kept | null => kept,

      /** Takes the vocabulary of the product, in the place of any that it had. */
      publish: (text: string, now: number): { readonly published: true } | Refused => {
        const reading = Vocabulary.read(text)
        if ('refused' in reading) return reading

        sql.whole(() => {
          if (kept === null) Schema.create(sql)
          sql.run(
            `INSERT INTO about (only, vocabulary, began) VALUES (1, ?1, ?2)
            ON CONFLICT DO UPDATE SET vocabulary = excluded.vocabulary`,
            text,
            now,
          )
        })
        kept = load()
        return { published: true }
      },
    }
  },
} as const
