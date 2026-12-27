import { Column, onlyRow, type Row, type Sql } from '@reflex/ledger'
import type { KeyOf } from './key.ts'
import { Name } from './name.ts'

const DAY = 86_400_000

/** For how long somebody who is let in may take to come. */
const WAITS_FOR = 14 * DAY

/** For how long a key still opens once there is a newer one. */
const OLD_KEY_LASTS = DAY

/** How many keys of a kind may open at once. */
const MOST_KEYS = 10

/** For how long what was ended can be taken back. */
const TAKEN_BACK_WITHIN = 30 * DAY

const MOST_PEOPLE = 50

/** What an account may use: docs/specs/014-accounts/accounts.md, "What it may cost". */
export type Most = { readonly projects: number; readonly messages: number }

const MOST: Most = { projects: 20, messages: 1_000_000 }

/** Somebody at GitHub: their number stays, and their name does not. */
export type Someone = { readonly number: number; readonly name: string }

/** A project, and the object that keeps all that it told, by a name that nobody outside ever hears. */
export type ProjectSeen = { readonly name: string; readonly object: string }

/** All that somebody can reach of an account. Whatever is not in here is not there for them. */
export type AccountSeen = {
  readonly name: string
  /** When it was ended, for as long as that can be taken back. Then nothing in it can be reached. */
  readonly ended: number | null
  readonly projects: readonly ProjectSeen[]
  readonly most: Most
}

/** Since when a key is there, and until when an older one still opens, or null when none does. */
export type KeyKept = { readonly since: number; readonly olderUntil: number | null }

export type Opened = { readonly by: KeyOf; readonly account: AccountSeen }

/** All that the page of an account shows. */
export type AccountWhole = {
  readonly name: string
  readonly ended: number | null
  readonly most: Most
  readonly projects: readonly (ProjectSeen & {
    readonly since: number
    readonly ended: number | null
  })[]
  readonly people: readonly (Someone & { readonly since: number })[]
  /** Who was let in and did not come yet, by their name at GitHub. */
  readonly expected: readonly { readonly name: string; readonly until: number }[]
  /** The key of each kind, or null where there is none. */
  readonly keys: Readonly<Record<KeyOf, KeyKept | null>>
  /** The address that hears of new tasks. */
  readonly listener: string | null
}

/** Who hears of the new tasks of a project, and what that project is called. */
export type Heard = {
  readonly account: string
  readonly project: string
  readonly listener: { readonly address: string; readonly secret: string } | null
}

export type Refused = { readonly refused: string }

const TABLES = [
  `CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    opened INTEGER NOT NULL,
    opened_by INTEGER, -- the number at GitHub of who did it by themselves
    ended INTEGER,
    most_projects INTEGER NOT NULL,
    most_messages INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS people (
    account INTEGER NOT NULL,
    number INTEGER NOT NULL, -- at GitHub
    name TEXT NOT NULL, -- there, when they last came
    since INTEGER NOT NULL,
    PRIMARY KEY (account, number)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS people_by_number ON people (number)`,
  `CREATE TABLE IF NOT EXISTS expected (
    account INTEGER NOT NULL,
    name TEXT NOT NULL, -- at GitHub, in small letters
    until INTEGER NOT NULL,
    PRIMARY KEY (account, name)
  ) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS expected_by_name ON expected (name)`,
  `CREATE TABLE IF NOT EXISTS keys (
    digest TEXT PRIMARY KEY,
    account INTEGER NOT NULL,
    of TEXT NOT NULL, -- makers or sites
    made INTEGER NOT NULL,
    until INTEGER -- when it ends, once there is a newer one
  ) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS projects (
    nth INTEGER PRIMARY KEY,
    account INTEGER NOT NULL,
    name TEXT NOT NULL,
    object TEXT NOT NULL UNIQUE,
    since INTEGER NOT NULL,
    ended INTEGER,
    UNIQUE (account, name)
  )`,
  `CREATE TABLE IF NOT EXISTS listeners (
    account INTEGER PRIMARY KEY,
    address TEXT NOT NULL,
    secret TEXT NOT NULL
  )`,
]

/** How GitHub tells names apart: it does not mind capitals. */
const plain = (name: string): string => name.toLowerCase()

const projectIn = (row: Row): ProjectSeen => ({
  name: Column.text(row, 'name'),
  object: Column.text(row, 'object'),
})

const mostIn = (row: Row): Most => ({
  projects: Column.number(row, 'most_projects'),
  messages: Column.number(row, 'most_messages'),
})

/**
 * Who has which projects in a hosted Reflex, and who may reach them. Whoever asks for an account by
 * its name has to know already that its reader may see it, from `seenBy` or `openedBy`.
 */
export const Accounts = {
  on: (sql: Sql) => {
    for (const table of TABLES) sql.run(table)

    const rowOf = (name: string): Row | null =>
      sql.run(`SELECT * FROM accounts WHERE name = ?`, name)[0] ?? null

    /** The account that a page or a key has shown to be there. */
    const accountOf = (name: string): Row => {
      const row = rowOf(name)
      if (row === null) throw new Error(`there is no account ${name}`)
      return row
    }

    const idOf = (name: string): number => Column.number(accountOf(name), 'id')

    const seen = (row: Row): AccountSeen => {
      const ended = Column.orNull(row, 'ended')
      const projects =
        ended === null
          ? sql.run(
              `SELECT name, object FROM projects WHERE account = ? AND ended IS NULL ORDER BY nth`,
              Column.number(row, 'id'),
            )
          : []
      return {
        name: Column.text(row, 'name'),
        ended,
        projects: projects.map(projectIn),
        most: mostIn(row),
      }
    }

    const add = (account: number, { number, name }: Someone, now: number): void => {
      sql.run(
        `INSERT INTO people (account, number, name, since) VALUES (?, ?, ?, ?)
        ON CONFLICT DO UPDATE SET name = excluded.name`,
        account,
        number,
        name,
        now,
      )
    }

    const countIn = (table: 'people' | 'expected', account: number): number =>
      Column.number(
        onlyRow(sql.run(`SELECT count(*) AS n FROM ${table} WHERE account = ?`, account)),
        'n',
      )

    /** Whoever did not come in time is not expected any more. */
    const lapse = (now: number): void => {
      sql.run(`DELETE FROM expected WHERE until <= ?`, now)
    }

    return {
      /** The one account of a Reflex at home. It has no name, for nobody ever has to say it, and no limit. */
      atHome: (now: number): AccountSeen => {
        sql.run(
          `INSERT INTO accounts (name, opened, most_projects, most_messages) VALUES ('', ?1, ?2, ?2)
          ON CONFLICT DO NOTHING`,
          now,
          Number.MAX_SAFE_INTEGER,
        )
        return seen(accountOf(''))
      },

      /** All accounts that somebody is in. */
      seenBy: (number: number): readonly AccountSeen[] =>
        sql
          .run(
            `SELECT accounts.* FROM people JOIN accounts ON accounts.id = people.account
            WHERE people.number = ? ORDER BY people.since, accounts.id`,
            number,
          )
          .map(seen),

      /** What a key opens, by its digest, or null when it opens nothing. */
      openedBy: (digest: string, now: number): Opened | null => {
        const [row] = sql.run(
          `SELECT accounts.*, keys.of FROM keys JOIN accounts ON accounts.id = keys.account
          WHERE digest = ? AND coalesce(until > ?, 1) AND ended IS NULL`,
          digest,
          now,
        )
        return row === undefined
          ? null
          : { by: Column.oneOf(row, 'of', ['makers', 'sites']), account: seen(row) }
      },

      /** Where a message goes, and how many a month may, or null when there is no such project. */
      takes: (
        account: string,
        project: string,
      ): { readonly object: string; readonly most: number } | null => {
        const [row] = sql.run(
          `SELECT object, most_messages FROM projects JOIN accounts ON accounts.id = projects.account
          WHERE accounts.name = ? AND projects.name = ?
            AND projects.ended IS NULL AND accounts.ended IS NULL`,
          account,
          project,
        )
        return row === undefined
          ? null
          : { object: Column.text(row, 'object'), most: Column.number(row, 'most_messages') }
      },

      /** Who hears of a new task of the project that this object keeps. */
      heard: (object: string): Heard | null => {
        const [row] = sql.run(
          `SELECT accounts.name AS account, projects.name AS project, address, secret
          FROM projects JOIN accounts ON accounts.id = projects.account
          LEFT JOIN listeners ON listeners.account = accounts.id
          WHERE object = ? AND projects.ended IS NULL AND accounts.ended IS NULL`,
          object,
        )
        if (row === undefined) return null

        const listener =
          row['address'] === null
            ? null
            : { address: Column.text(row, 'address'), secret: Column.text(row, 'secret') }
        return {
          account: Column.text(row, 'account'),
          project: Column.text(row, 'project'),
          listener,
        }
      },

      whole: (name: string, now: number): AccountWhole => {
        const row = accountOf(name)
        const id = Column.number(row, 'id')
        lapse(now)
        const keyOf = (of: KeyOf): KeyKept | null => {
          const [key] = sql.run(
            `SELECT max(made) AS since, max(until) FILTER (WHERE until > ?) AS older FROM keys
            WHERE account = ? AND of = ? GROUP BY of`,
            now,
            id,
            of,
          )
          return key === undefined
            ? null
            : { since: Column.number(key, 'since'), olderUntil: Column.orNull(key, 'older') }
        }
        const [listener] = sql.run(`SELECT address FROM listeners WHERE account = ?`, id)
        return {
          name,
          ended: Column.orNull(row, 'ended'),
          most: mostIn(row),
          projects: sql
            .run(`SELECT * FROM projects WHERE account = ? ORDER BY nth`, id)
            .map((one) => ({
              ...projectIn(one),
              since: Column.number(one, 'since'),
              ended: Column.orNull(one, 'ended'),
            })),
          people: sql
            .run(`SELECT * FROM people WHERE account = ? ORDER BY since, number`, id)
            .map((one) => ({
              number: Column.number(one, 'number'),
              name: Column.text(one, 'name'),
              since: Column.number(one, 'since'),
            })),
          expected: sql
            .run(`SELECT name, until FROM expected WHERE account = ? ORDER BY until, name`, id)
            .map((one) => ({
              name: Column.text(one, 'name'),
              until: Column.number(one, 'until'),
            })),
          keys: { makers: keyOf('makers'), sites: keyOf('sites') },
          listener: listener === undefined ? null : Column.text(listener, 'address'),
        }
      },

      /** Whether somebody is in an account that they opened by themselves, for each opens one. */
      hasOpened: ({ number }: Someone): boolean =>
        sql.run(
          `SELECT 1 FROM accounts JOIN people ON people.account = accounts.id AND number = opened_by
          WHERE opened_by = ?`,
          number,
        ).length > 0,

      /** Opens an account with these people in it, of whom one may have done it by themselves. */
      open: (
        name: string,
        { people, by }: { readonly people: readonly Someone[]; readonly by: Someone | null },
        now: number,
      ): { readonly opened: true } | Refused => {
        if (!Name.isOne(name)) {
          return {
            refused:
              'the name has to be 1 to 40 small letters, digits and dashes, and to begin with a letter or a digit',
          }
        }
        if (rowOf(name) !== null) return { refused: `somebody has the name ${name} already` }

        sql.whole(() => {
          sql.run(
            `INSERT INTO accounts (name, opened, opened_by, most_projects, most_messages)
            VALUES (?, ?, ?, ?, ?)`,
            name,
            now,
            by?.number ?? null,
            MOST.projects,
            MOST.messages,
          )
          for (const person of people) add(idOf(name), person, now)
        })
        return { opened: true }
      },

      /** Sets how much an account may use, and says whether there is one of that name. */
      allow: (
        name: string,
        most: { readonly [Kind in keyof Most]?: number | undefined },
      ): boolean =>
        sql.run(
          `UPDATE accounts SET most_projects = coalesce(?, most_projects),
            most_messages = coalesce(?, most_messages) WHERE name = ? RETURNING id`,
          most.projects ?? null,
          most.messages ?? null,
          name,
        ).length > 0,

      /** Somebody signed in: whoever expected them has them in, and everybody sees their name of today. */
      greet: (person: Someone, now: number): void => {
        sql.whole(() => {
          lapse(now)
          sql.run(`UPDATE people SET name = ? WHERE number = ?`, person.name, person.number)
          for (const row of sql.run(
            `DELETE FROM expected WHERE name = ? RETURNING account`,
            plain(person.name),
          )) {
            add(Column.number(row, 'account'), person, now)
          }
        })
      },

      /** Lets somebody in from their next sign-in on. */
      letIn: (name: string, whom: string, now: number): { readonly expected: true } | Refused => {
        const id = idOf(name)
        lapse(now)
        const isIn = sql
          .run(`SELECT name FROM people WHERE account = ?`, id)
          .some((row) => plain(Column.text(row, 'name')) === plain(whom))
        if (isIn) return { refused: `${whom} is in it already` }
        if (countIn('people', id) + countIn('expected', id) >= MOST_PEOPLE) {
          return { refused: `it has ${MOST_PEOPLE} people, and that is the most` }
        }
        sql.run(
          `INSERT INTO expected (account, name, until) VALUES (?, ?, ?)
          ON CONFLICT DO UPDATE SET until = excluded.until`,
          id,
          plain(whom),
          now + WAITS_FOR,
        )
        return { expected: true }
      },

      /** Expects somebody no more. */
      forgetExpected: (name: string, whom: string): void => {
        sql.run(`DELETE FROM expected WHERE account = ? AND name = ?`, idOf(name), plain(whom))
      },

      takeOut: (name: string, number: number): { readonly out: true } | Refused => {
        const id = idOf(name)
        const people = sql.run(`SELECT number FROM people WHERE account = ?`, id)
        if (!people.some((row) => row['number'] === number)) {
          return { refused: 'nobody with that number is in it' }
        }
        if (people.length === 1) {
          return { refused: 'the last one cannot be taken out, for nobody could come in any more' }
        }
        sql.run(`DELETE FROM people WHERE account = ? AND number = ?`, id, number)
        return { out: true }
      },

      /** Keeps the digest of a new key. The one before it opens for one more day, so that nothing stands still. */
      keepKey: (
        name: string,
        of: KeyOf,
        digest: string,
        now: number,
      ): { readonly kept: true } | Refused => {
        const id = idOf(name)
        sql.run(`DELETE FROM keys WHERE until <= ?`, now)
        const there = sql.run(`SELECT 1 FROM keys WHERE account = ? AND of = ?`, id, of).length
        if (there >= MOST_KEYS) {
          return { refused: `${MOST_KEYS} of them open something already, and that is the most` }
        }
        sql.whole(() => {
          sql.run(
            `UPDATE keys SET until = ? WHERE account = ? AND of = ? AND until IS NULL`,
            now + OLD_KEY_LASTS,
            id,
            of,
          )
          sql.run(
            `INSERT INTO keys (digest, account, of, made) VALUES (?, ?, ?, ?)`,
            digest,
            id,
            of,
            now,
          )
        })
        return { kept: true }
      },

      /** Closes the keys before the last one at once, for one that got into other hands. */
      endOldKeys: (name: string, of: KeyOf): void => {
        sql.run(
          `DELETE FROM keys WHERE account = ? AND of = ? AND until IS NOT NULL`,
          idOf(name),
          of,
        )
      },

      /** Has this address hear of each new task, or nobody. */
      listen: (
        name: string,
        listener: { readonly address: string; readonly secret: string } | null,
      ): void => {
        const id = idOf(name)
        sql.run(`DELETE FROM listeners WHERE account = ?`, id)
        if (listener === null) return
        sql.run(
          `INSERT INTO listeners (account, address, secret) VALUES (?, ?, ?)`,
          id,
          listener.address,
          listener.secret,
        )
      },

      /** Puts a project on the list, and says which object keeps it from then on. */
      enlist: (
        name: string,
        project: string,
        now: number,
        object: string = crypto.randomUUID(),
      ): ProjectSeen | Refused => {
        const row = accountOf(name)
        const id = Column.number(row, 'id')
        const all = sql.run(`SELECT name, object, ended FROM projects WHERE account = ?`, id)
        const same = all.find((one) => one['name'] === project)
        if (same !== undefined) {
          return same['ended'] === null
            ? projectIn(same)
            : { refused: `${project} was ended, and can be taken back on the page of ${name}` }
        }
        const most = Column.number(row, 'most_projects')
        if (all.length >= most)
          return { refused: `${name} has ${most} projects, and may have no more` }

        sql.run(
          `INSERT INTO projects (account, name, object, since) VALUES (?, ?, ?, ?)`,
          id,
          project,
          object,
          now,
        )
        return { name: project, object }
      },

      /** Ends a project, or the account with all that is in it. It can be taken back for 30 days. */
      end: (name: string, project: string | null, now: number): void => {
        const id = idOf(name)
        if (project === null) {
          sql.run(`UPDATE accounts SET ended = ? WHERE id = ? AND ended IS NULL`, now, id)
        } else {
          sql.run(
            `UPDATE projects SET ended = ? WHERE account = ? AND name = ? AND ended IS NULL`,
            now,
            id,
            project,
          )
        }
      },

      takeBack: (name: string, project: string | null): void => {
        const id = idOf(name)
        if (project === null) sql.run(`UPDATE accounts SET ended = NULL WHERE id = ?`, id)
        else sql.run(`UPDATE projects SET ended = NULL WHERE account = ? AND name = ?`, id, project)
      },

      /** When the first thing that was ended is to go, or null when nothing was. */
      nextToGo: (): number | null => {
        const row = onlyRow(
          sql.run(
            `SELECT min(ended) AS first FROM
            (SELECT ended FROM accounts UNION ALL SELECT ended FROM projects)`,
          ),
        )
        const first = Column.orNull(row, 'first')
        return first === null ? null : first + TAKEN_BACK_WITHIN
      },

      /** The objects of all that cannot be taken back any more. */
      toGo: (now: number): readonly string[] =>
        sql
          .run(
            `SELECT object FROM projects JOIN accounts ON accounts.id = projects.account
            WHERE min(coalesce(projects.ended, ?1), coalesce(accounts.ended, ?1)) <= ?1 - ?2`,
            now,
            TAKEN_BACK_WITHIN,
          )
          .map((row) => Column.text(row, 'object')),

      /** Forgets a project whose object is empty now. */
      forget: (object: string): void => {
        sql.run(`DELETE FROM projects WHERE object = ?`, object)
      },

      /** Forgets the accounts that cannot be taken back any more, once none of their projects is left. */
      forgetEnded: (now: number): void => {
        sql.whole(() => {
          for (const row of sql.run(
            `DELETE FROM accounts WHERE ended <= ?
              AND NOT EXISTS (SELECT 1 FROM projects WHERE account = accounts.id) RETURNING id`,
            now - TAKEN_BACK_WITHIN,
          )) {
            for (const table of ['people', 'expected', 'keys', 'listeners'])
              sql.run(`DELETE FROM ${table} WHERE account = ?`, Column.number(row, 'id'))
          }
        })
      },
    }
  },
} as const
