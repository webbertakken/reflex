import { Closings, type RanWithout } from './closings.ts'
import { FactAt } from './fact-at.ts'
import { Column, type Sql } from './sql.ts'
import { Tasks, type ActKept } from './tasks.ts'

/** What was done about a problem or a why: by a person or an agent, or by Reflex itself. */
export type Did =
  | ActKept['did']
  | { readonly does: 'put'; readonly byItself: boolean }
  /** A person asked why a fact is as it is. */
  | { readonly does: 'ask why' }
  /** A person chose not to have it repaired. */
  | { readonly does: 'only count' }
  /** A person saw that it is over, or Reflex did by what it counted. */
  | { readonly does: 'close'; readonly byItself: RanWithout | null }
  /** An error came in spite of it, or a person opened it again. */
  | { readonly does: 'come back' | 'open again' }
  /** Its repair was found proven, or an error came in spite of it. */
  | { readonly does: 'prove' | 'fail' }

export type Happening = { readonly at: number; readonly did: Did }

const whenever = (at: number | null, did: Did): Happening[] => (at === null ? [] : [{ at, did }])

export const History = {
  /** All that was done about a problem since its first error, in its order. */
  of: (sql: Sql, problem: number): readonly Happening[] => {
    const { actsOf } = Tasks.in(sql)
    const ofTasks = sql
      .run(
        `SELECT id, put, by_itself, proven, failed FROM tasks WHERE problem = ? ORDER BY id`,
        problem,
      )
      .flatMap((row) => [
        ...whenever(Column.number(row, 'put'), {
          does: 'put',
          byItself: Column.number(row, 'by_itself') === 1,
        }),
        ...actsOf(Column.number(row, 'id')),
        ...whenever(Column.orNull(row, 'proven'), { does: 'prove' }),
        ...whenever(Column.orNull(row, 'failed'), { does: 'fail' }),
      ])
    const onlyCounted = sql
      .run(`SELECT only_counted FROM problems WHERE number = ?`, problem)
      .flatMap((row) => whenever(Column.orNull(row, 'only_counted'), { does: 'only count' }))

    const closings = Closings.in(sql)
      .of(problem)
      .flatMap(({ at, byItself, ended, isOpened }) => [
        ...whenever(at, { does: 'close', byItself }),
        ...whenever(ended, { does: isOpened ? 'open again' : 'come back' }),
      ])
    return [...ofTasks, ...closings, ...onlyCounted].toSorted((one, other) => one.at - other.at)
  },

  /** All that was done about what somebody reported, but for what its reporter was told. */
  ofReport: (sql: Sql, report: number): readonly Happening[] => {
    const { actsOf } = Tasks.in(sql)
    return sql
      .run(`SELECT id, put, by_itself FROM tasks WHERE report = ? ORDER BY id`, report)
      .flatMap((row) => [
        {
          at: Column.number(row, 'put'),
          did: { does: 'put', byItself: Column.number(row, 'by_itself') === 1 } as const,
        },
        ...actsOf(Column.number(row, 'id')),
      ])
  },

  /** All that was done to what people asked at a fact, for as far as an agent ever had it. */
  ofFact: (sql: Sql, fact: FactAt): readonly Happening[] => {
    const { actsOf } = Tasks.in(sql)
    return sql
      .run(
        `SELECT id, put, task ->> 'asks' AS asks FROM tasks JOIN whys USING (id)
        WHERE fact = ? AND EXISTS (SELECT 1 FROM acts WHERE task = id AND act ->> 'does' = 'take')
        ORDER BY id`,
        FactAt.address(fact),
      )
      .flatMap((row) => [
        {
          at: Column.number(row, 'put'),
          did:
            row['asks'] === 'why'
              ? ({ does: 'ask why' } as const)
              : ({ does: 'put', byItself: false } as const),
        },
        ...actsOf(Column.number(row, 'id')),
      ])
  },
} as const
