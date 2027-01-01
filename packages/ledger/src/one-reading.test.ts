import { describe, expect, it } from 'vitest'
import { memory } from './memory.ts'
import { OneReading } from './one-reading.ts'

const ALL = 'SELECT name FROM boats ORDER BY name'
const ONE = 'SELECT name FROM boats WHERE name = ?'

const boats = () => {
  const sql = memory()
  sql.run('CREATE TABLE boats (name TEXT PRIMARY KEY)')
  sql.run(`INSERT INTO boats VALUES ('Ida'), ('Mona')`)
  const asked: string[] = []
  const reading = OneReading.of({
    run: (statement, ...values) => {
      asked.push([statement, ...values].join(' '))
      return sql.run(statement, ...values)
    },
    whole: sql.whole,
  })
  const names = () => reading.run(ALL).map(({ name }) => name)
  return { reading, asked, names }
}

// docs/specs/004-interface-design/pages.md, "How fast"
describe('what is done on one reading', () => {
  it('asks the same only once, and something else by itself', () => {
    const { reading, asked } = boats()

    const answers = reading.atOnce(() => [
      reading.run(ONE, 'Ida'),
      reading.run(ONE, 'Mona'),
      reading.run(ONE, 'Ida'),
      reading.atOnce(() => reading.run(ONE, 'Mona')),
    ])

    expect(answers).toEqual([
      [{ name: 'Ida' }],
      [{ name: 'Mona' }],
      [{ name: 'Ida' }],
      [{ name: 'Mona' }],
    ])
    expect(asked).toEqual([`${ONE} Ida`, `${ONE} Mona`])
  })

  it.each([
    `INSERT INTO boats VALUES ('Nora')`,
    `WITH more AS (SELECT 'Nora' AS name) INSERT INTO boats SELECT name FROM more`,
  ])('sees what it wrote: %s', (statement) => {
    const { reading, names } = boats()

    const [before, after] = reading.atOnce(() => {
      const first = names()
      reading.run(statement)
      return [first, names()]
    })

    expect(before).toEqual(['Ida', 'Mona'])
    expect(after).toEqual(['Ida', 'Mona', 'Nora'])
  })

  it('forgets what it read of something that was not done after all', () => {
    const { reading, names } = boats()

    const seen = reading.atOnce(() => {
      const sink = () =>
        reading.whole(() => {
          reading.run('DELETE FROM boats')
          expect(names()).toEqual([])
          throw new Error('they float')
        })
      expect(sink).toThrow('they float')
      return names()
    })

    expect(seen).toEqual(['Ida', 'Mona'])
  })

  it('keeps nothing once it is over, also when it failed', () => {
    const { reading, asked, names } = boats()

    expect(() =>
      reading.atOnce(() => {
        names()
        throw new Error('fog')
      }),
    ).toThrow('fog')
    names()
    names()

    expect(asked).toEqual([ALL, ALL, ALL])
    expect(() =>
      reading.whole(() => {
        throw new Error('fog')
      }),
    ).toThrow('fog')
  })
})
