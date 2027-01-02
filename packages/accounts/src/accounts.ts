import { Column, onlyRow, type Row, type Sql } from '@reflex/ledger'
import { Ending, goneIn } from './ending.ts'
import { KeyUses, type KeyUse } from './key-uses.ts'
import type { KeyOf } from './key.ts'
import { Name } from './name.ts'
import type { Refused } from './refused.ts'

const DAY = 86_400_000

/** For how long somebody who is let in may take to come. */
const WAITS_FOR = 14 * DAY

/** For how long a key still opens once there is a newer one. */
const OLD_KEY_LASTS = DAY

/** How many keys of a kind may open at once. */
const MOST_KEYS = 10

const MOST_PEOPLE = 50

/** How many accounts somebody may open within this time, when they left those before. */
const MOST_OPENED = 3
const OPENED_LATELY = 30 * DAY

/** What an account may use: docs/specs/014-accounts/accounts.md, "What it may cost". */
export type Most = { readonly projects: number; readonly messages: number }

const MOST: Most = { projects: 20, messages: 1_000_000 }

/** Somebody at GitHub: their number stays, and their name does not. */
export type Someone = { readonly number: number; readonly name: string }

/** A project, and the object that keeps all that it told, by a name that nobody outside ever hears. */
export type ProjectSeen = {
  readonly name: string
  readonly object: string
  /** When an agent handed over what it may tell for the first time. */
  readonly since: number
}

/** All that somebody can reach of an account. Whatever is not in here is not there for them. */
export type AccountSeen = {
  readonly name: string
  /** What it was called before, which still opens it. */
  readonly formerly: readonly string[]
  /** Those that nobody ended, and none once the account itself is. */
  readonly projects: readonly ProjectSeen[]
  readonly most: Most
}

/** Since when a key is there, and until when an older one still opens, or null when none does. */
export type KeyKept = {
  readonly since: number
  readonly olderUntil: number | null
  /** Where it was used, and where those before it still are. */
  readonly uses: readonly KeyUse[]
  readonly olderUses: readonly KeyUse[]
}

export type Opened = { readonly by: KeyOf; readonly account: AccountSeen }

/** All that the page of an account shows. */
export type AccountWhole = {
  readonly name: string
  /** What it was called before, the last one first. */
  readonly formerly: readonly string[]
  /** When all of it is gone for good, once somebody ended it. */
  readonly gone: number | null
  readonly most: Most
  readonly projects: readonly (ProjectSeen & { readonly gone: number | null })[]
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

const NO_NAME: Refused = {
  refused:
    'the name has to be 1 to 40 small letters, digits and dashes, and to begin with a letter or a digit',
}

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
  // The names of accounts that are gone, for what is out there goes on sending to them.
  `CREATE TABLE IF NOT EXISTS gone (name TEXT PRIMARY KEY) WITHOUT ROWID`,
  // What accounts were called before, for what is out there goes on sending to those names too.
  `CREATE TABLE IF NOT EXISTS former (
    nth INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    account INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS listeners (
    account INTEGER PRIMARY KEY,
    address TEXT NOT NULL,
    secret TEXT NOT NULL
  )`,
]

/** The account that is called so, or was. No name ever stands for two of them. */
const CALLED = `(SELECT id FROM accounts WHERE name = ?1
  UNION ALL SELECT account FROM former WHERE name = ?1)`

/** How GitHub tells names apart: it does not mind capitals. */
const plain = (name: string): string => name.toLowerCase()

const projectIn = (row: Row): ProjectSeen => ({
  name: Column.text(row, 'name'),
  object: Column.text(row, 'object'),
  since: Column.number(row, 'since'),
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
    const keyUses = KeyUses.in(sql)

    const rowOf = (name: string): Row | null =>
      sql.run(`SELECT * FROM accounts WHERE id = ${CALLED}`, name)[0] ?? null

    const formerlyOf = (account: number): readonly string[] =>
      sql
        .run(`SELECT name FROM former WHERE account = ? ORDER BY nth DESC`, account)
        .map((row) => Column.text(row, 'name'))

    /** The account that a page or a key has shown to be there. */
    const accountOf = (name: string): Row => {
      const row = rowOf(name)
      if (row === null) throw new Error(`there is no account ${name}`)
      return row
    }

    const idOf = (name: string): number => Column.number(accountOf(name), 'id')

    const seen = (row: Row): AccountSeen => {
      const projects =
        goneIn(row) === null
          ? sql.run(
              `SELECT name, object, since FROM projects WHERE account = ? AND ended IS NULL ORDER BY nth`,
              Column.number(row, 'id'),
            )
          : []
      return {
        name: Column.text(row, 'name'),
        formerly: formerlyOf(Column.number(row, 'id')),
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
      openedBy: (digest: string, now: number, project: string | null = null): Opened | null => {
        const [row] = sql.run(
          `SELECT accounts.*, keys.of FROM keys JOIN accounts ON accounts.id = keys.account
          WHERE digest = ? AND coalesce(until > ?, 1) AND ended IS NULL`,
          digest,
          now,
        )
        if (row === undefined) return null
        keyUses.write(digest, Column.number(row, 'id'), project, now)
        return { by: Column.oneOf(row, 'of', ['makers', 'sites']), account: seen(row) }
      },

      /** Where a message goes, and how many a month may, or null when there is no such project. */
      takes: (
        account: string,
        project: string,
      ): { readonly object: string; readonly most: number } | null => {
        const [row] = sql.run(
          `SELECT object, most_messages FROM projects JOIN accounts ON accounts.id = projects.account
          WHERE accounts.id = ${CALLED} AND projects.name = ?2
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
            : {
                since: Column.number(key, 'since'),
                olderUntil: Column.orNull(key, 'older'),
                uses: keyUses.of(id, of, { isOlder: false, now }),
                olderUses: keyUses.of(id, of, { isOlder: true, now }),
              }
        }
        const [listener] = sql.run(`SELECT address FROM listeners WHERE account = ?`, id)
        return {
          name: Column.text(row, 'name'),
          formerly: formerlyOf(id),
          gone: goneIn(row),
          most: mostIn(row),
          projects: sql
            .run(`SELECT * FROM projects WHERE account = ? ORDER BY nth`, id)
            .map((one) => ({
              ...projectIn(one),
              gone: goneIn(one),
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

      /**
       * Whether somebody opened all accounts that they may for now: the one that they are in, or so
       * many lately that leaving each would be a way round every limit.
       */
      hasOpened: ({ number }: Someone, now: number): boolean => {
        const row = onlyRow(
          sql.run(
            `SELECT count(number) AS is_in, count(*) FILTER (WHERE opened > ?) AS lately FROM accounts
            LEFT JOIN people ON people.account = accounts.id AND number = opened_by
            WHERE opened_by = ?`,
            now - OPENED_LATELY,
            number,
          ),
        )
        return Column.number(row, 'is_in') > 0 || Column.number(row, 'lately') >= MOST_OPENED
      },

      /** Opens an account with these people in it, of whom one may have done it by themselves. */
      open: (
        name: string,
        { people, by }: { readonly people: readonly Someone[]; readonly by: Someone | null },
        now: number,
      ): { readonly opened: true } | Refused => {
        if (!Name.isOne(name)) return NO_NAME
        if (rowOf(name) !== null) return { refused: `somebody has the name ${name} already` }
        // Whoever runs this Reflex may give it to somebody again, and nobody takes it by themselves.
        const wasTaken = sql.run(`SELECT 1 FROM gone WHERE name = ?`, name).length > 0
        if (wasTaken && by !== null) return { refused: `somebody had the name ${name} before` }

        sql.whole(() => {
          sql.run(`DELETE FROM gone WHERE name = ?`, name)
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

      /** Calls an account otherwise from now on. What it was called goes on opening it. */
      rename: (name: string, to: string): { readonly renamed: true } | Refused => {
        const row = rowOf(name)
        if (row === null) return { refused: `there is no account ${name}` }
        if (!Name.isOne(to)) return NO_NAME
        const [id, now] = [Column.number(row, 'id'), Column.text(row, 'name')]
        if (now === to) return { refused: `it has the name ${to} already` }
        const other = rowOf(to)
        if (other !== null && Column.number(other, 'id') !== id) {
          return { refused: `somebody has the name ${to} already` }
        }

        sql.whole(() => {
          sql.run(`DELETE FROM former WHERE name = ?`, to)
          sql.run(`DELETE FROM gone WHERE name = ?`, to)
          sql.run(`INSERT INTO former (name, account) VALUES (?, ?)`, now, id)
          sql.run(`UPDATE accounts SET name = ? WHERE id = ?`, to, id)
        })
        return { renamed: true }
      },

      /** Sets how much an account may use, and says whether there is one of that name. */
      allow: (
        name: string,
        most: { readonly [Kind in keyof Most]?: number | undefined },
      ): boolean =>
        sql.run(
          `UPDATE accounts SET most_projects = coalesce(?2, most_projects),
            most_messages = coalesce(?3, most_messages) WHERE id = ${CALLED} RETURNING id`,
          name,
          most.projects ?? null,
          most.messages ?? null,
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

      /**
       * Keeps the digest of a new key. The one before it opens for one more day, so that nothing
       * stands still. Whoever names the moment of the last one that they saw makes none when there is
       * a newer one, as when a browser sends the same form again. One that got into other hands
       * opens nothing from now on.
       */
      keepKey: (
        name: string,
        of: KeyOf,
        digest: string,
        now: number,
        {
          after,
          hasLeaked = false,
        }: { readonly after?: number; readonly hasLeaked?: boolean } = {},
      ): { readonly kept: true } | Refused => {
        const id = idOf(name)
        const [last] = sql.run(
          `SELECT max(made) AS made FROM keys WHERE account = ? AND of = ? GROUP BY of`,
          id,
          of,
        )
        if (after !== undefined && after !== (last === undefined ? 0 : last['made'])) {
          return { refused: 'a newer one was made since you loaded this page' }
        }
        sql.run(`DELETE FROM keys WHERE until <= ?`, now)
        keyUses.forget()
        const there = sql.run(`SELECT 1 FROM keys WHERE account = ? AND of = ?`, id, of).length
        if (there >= MOST_KEYS && !hasLeaked) {
          return { refused: `${MOST_KEYS} of them open something already, and that is the most` }
        }
        sql.whole(() => {
          if (hasLeaked) sql.run(`DELETE FROM keys WHERE account = ? AND of = ?`, id, of)
          else {
            sql.run(
              `UPDATE keys SET until = ? WHERE account = ? AND of = ? AND until IS NULL`,
              now + OLD_KEY_LASTS,
              id,
              of,
            )
          }
          sql.run(
            `INSERT INTO keys (digest, account, of, made) VALUES (?, ?, ?, ?)`,
            digest,
            id,
            of,
            now,
          )
        })
        keyUses.forget()
        return { kept: true }
      },

      /** Closes the keys before the last one at once, for one that got into other hands. */
      endOldKeys: (name: string, of: KeyOf): void => {
        sql.run(
          `DELETE FROM keys WHERE account = ? AND of = ? AND until IS NOT NULL`,
          idOf(name),
          of,
        )
        keyUses.forget()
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
        if (goneIn(row) !== null) return { refused: `${name} was ended` }
        const id = Column.number(row, 'id')
        const all = sql.run(`SELECT name, object, since, ended FROM projects WHERE account = ?`, id)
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
        return { name: project, object, since: now }
      },

      /**
       * The objects that are called as their project is. Those were there before the accounts, and live
       * wherever their first message came from.
       */
      fromBefore: (): readonly string[] =>
        sql
          .run(`SELECT object FROM projects WHERE object = name AND ended IS NULL ORDER BY nth`)
          .map((row) => Column.text(row, 'object')),

      /** Another object keeps a project from now on. */
      isMoved: (from: string, to: string): void => {
        sql.run(`UPDATE projects SET object = ? WHERE object = ?`, to, from)
      },

      ...Ending.in(sql, idOf),
    }
  },
} as const
